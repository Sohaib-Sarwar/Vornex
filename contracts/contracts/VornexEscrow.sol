// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";

/// The part of EIP-3009 this contract uses. Circle's USDC implements it.
interface IERC3009 {
    function receiveWithAuthorization(
        address from,
        address to,
        uint256 value,
        uint256 validAfter,
        uint256 validBefore,
        bytes32 nonce,
        uint8 v,
        bytes32 r,
        bytes32 s
    ) external;
}

/// @title VornexEscrow
/// @notice Holds a remittance until the receiver claims it, or returns it to the sender.
/// @dev Every function may be submitted by anyone (a relayer pays the gas). Authority comes only
///      from signatures, so the relayer can delay a transaction but can never redirect money.
///      There is deliberately no owner, no pause, no fee and no upgrade path.
contract VornexEscrow is EIP712, ReentrancyGuard {
    using SafeERC20 for IERC20;

    enum Status {
        None,
        Pending,
        Claimed,
        Refunded
    }

    struct Remittance {
        address sender;
        uint64 expiresAt;
        Status status;
        address claimKey;
        uint256 amount;
    }

    uint256 public constant MIN_LIFETIME = 1 hours;
    uint256 public constant MAX_LIFETIME = 30 days;

    bytes32 public constant CLAIM_TYPEHASH = keccak256("Claim(bytes32 id,address recipient)");
    bytes32 public constant CANCEL_TYPEHASH = keccak256("Cancel(bytes32 id)");

    IERC20 public immutable token;

    mapping(bytes32 id => Remittance) public remittances;

    event Created(
        bytes32 indexed id, address indexed sender, address claimKey, uint256 amount, uint64 expiresAt
    );
    event Claimed(bytes32 indexed id, address indexed recipient, uint256 amount);
    event Refunded(bytes32 indexed id, address indexed sender, uint256 amount);

    error ZeroValue();
    error BadExpiry();
    error AlreadyExists();
    error NotPending();
    error Expired();
    error NotExpired();
    error BadSignature();

    constructor(IERC20 token_) EIP712("VornexEscrow", "1") {
        if (address(token_) == address(0)) revert ZeroValue();
        token = token_;
    }

    /// @notice The id includes the sender, so nobody can occupy another sender's claim key.
    function remittanceId(address sender, address claimKey) public pure returns (bytes32) {
        return keccak256(abi.encode(sender, claimKey));
    }

    /// @notice Nonce the sender signs in the USDC authorization. It commits the signature to these
    ///         exact escrow terms: change the claim key or the expiry and the signature is invalid.
    function authorizationNonce(address claimKey, uint64 expiresAt) public view returns (bytes32) {
        return keccak256(abi.encode(block.chainid, address(this), claimKey, expiresAt));
    }

    /// @notice Lock USDC using one signature from the sender. No prior approval is needed.
    function create(
        address sender,
        uint256 amount,
        address claimKey,
        uint64 expiresAt,
        uint256 validAfter,
        uint256 validBefore,
        uint8 v,
        bytes32 r,
        bytes32 s
    ) external nonReentrant returns (bytes32 id) {
        if (amount == 0 || claimKey == address(0)) revert ZeroValue();
        if (expiresAt < block.timestamp + MIN_LIFETIME || expiresAt > block.timestamp + MAX_LIFETIME) {
            revert BadExpiry();
        }

        id = remittanceId(sender, claimKey);
        if (remittances[id].status != Status.None) revert AlreadyExists();
        remittances[id] = Remittance(sender, expiresAt, Status.Pending, claimKey, amount);

        IERC3009(address(token)).receiveWithAuthorization(
            sender,
            address(this),
            amount,
            validAfter,
            validBefore,
            authorizationNonce(claimKey, expiresAt),
            v,
            r,
            s
        );
        emit Created(id, sender, claimKey, amount, expiresAt);
    }

    /// @notice Pay the receiver. The claim key signs the receiver's address, so a copied
    ///         transaction can only ever pay that same receiver.
    function claim(bytes32 id, address recipient, bytes calldata signature) external nonReentrant {
        Remittance storage item = remittances[id];
        if (item.status != Status.Pending) revert NotPending();
        if (block.timestamp > item.expiresAt) revert Expired();
        if (recipient == address(0)) revert ZeroValue();
        _requireSigner(item.claimKey, keccak256(abi.encode(CLAIM_TYPEHASH, id, recipient)), signature);

        item.status = Status.Claimed;
        uint256 amount = item.amount;
        emit Claimed(id, recipient, amount);
        token.safeTransfer(recipient, amount);
    }

    /// @notice The sender takes the money back before it is claimed.
    function cancel(bytes32 id, bytes calldata signature) external nonReentrant {
        Remittance storage item = remittances[id];
        if (item.status != Status.Pending) revert NotPending();
        _requireSigner(item.sender, keccak256(abi.encode(CANCEL_TYPEHASH, id)), signature);
        _refund(id, item);
    }

    /// @notice After expiry anyone may trigger the refund. It always goes to the sender.
    function refundExpired(bytes32 id) external nonReentrant {
        Remittance storage item = remittances[id];
        if (item.status != Status.Pending) revert NotPending();
        if (block.timestamp <= item.expiresAt) revert NotExpired();
        _refund(id, item);
    }

    function _refund(bytes32 id, Remittance storage item) private {
        item.status = Status.Refunded;
        address sender = item.sender;
        uint256 amount = item.amount;
        emit Refunded(id, sender, amount);
        token.safeTransfer(sender, amount);
    }

    function _requireSigner(address expected, bytes32 structHash, bytes calldata signature) private view {
        (address signer, ECDSA.RecoverError err,) =
            ECDSA.tryRecover(_hashTypedDataV4(structHash), signature);
        if (err != ECDSA.RecoverError.NoError || signer != expected) revert BadSignature();
    }
}
