package app.vornex.crypto;

import java.math.BigInteger;
import java.util.Arrays;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.bouncycastle.asn1.x9.X9ECParameters;
import org.bouncycastle.crypto.ec.CustomNamedCurves;
import org.bouncycastle.crypto.params.Ed25519PrivateKeyParameters;
import org.bouncycastle.math.ec.ECPoint;
import org.bouncycastle.math.ec.FixedPointCombMultiplier;

/** Every key a wallet needs, made from its seed: BIP-32 for Ethereum, Bitcoin and Tron, SLIP-0010 for Solana. */
final class WalletKeys {
  private WalletKeys() {}
  private static final int H = 0x80000000;
  private static final X9ECParameters CURVE = CustomNamedCurves.getByName("secp256k1");

  /** Private key, then public key, for: Ethereum, Bitcoin (test), Tron, Solana. Bitcoin's public key is the short form. */
  static byte[][] derive(byte[] seed) throws Exception {
    byte[] evm = bip32(seed, 44 | H, 60 | H, H, 0, 0), btc = bip32(seed, 84 | H, 1 | H, H, 0, 0), tron = bip32(seed, 44 | H, 195 | H, H, 0, 0), sol = slip10(seed, 44 | H, 501 | H, H, H);
    return new byte[][] { evm, point(evm).getEncoded(false), btc, point(btc).getEncoded(true), tron, point(tron).getEncoded(false), sol, new Ed25519PrivateKeyParameters(sol, 0).generatePublicKey().getEncoded() };
  }

  private static ECPoint point(byte[] key) { return new FixedPointCombMultiplier().multiply(CURVE.getG(), new BigInteger(1, key)).normalize(); }

  private static byte[] hmac(byte[] key, byte[] data) throws Exception {
    Mac mac = Mac.getInstance("HmacSHA512"); mac.init(new SecretKeySpec(key, "HmacSHA512")); return mac.doFinal(data);
  }

  private static byte[] bip32(byte[] seed, int... path) throws Exception {
    BigInteger n = CURVE.getN();
    byte[] i = hmac("Bitcoin seed".getBytes("UTF-8"), seed);
    BigInteger k = new BigInteger(1, Arrays.copyOf(i, 32));
    if (k.signum() == 0 || k.compareTo(n) >= 0) throw new IllegalStateException("Unusable seed");
    for (int step : path) {
      byte[] data = new byte[37], from = step < 0 ? bytes32(k) : point(bytes32(k)).getEncoded(true);
      System.arraycopy(from, 0, data, step < 0 ? 1 : 0, from.length); index(data, step);
      i = hmac(Arrays.copyOfRange(i, 32, 64), data); Arrays.fill(data, (byte) 0);
      BigInteger left = new BigInteger(1, Arrays.copyOf(i, 32)); k = left.add(k).mod(n);
      if (left.compareTo(n) >= 0 || k.signum() == 0) throw new IllegalStateException("Unusable step"); // about 1 in 2^127
    }
    Arrays.fill(i, (byte) 0);
    return bytes32(k);
  }

  private static byte[] slip10(byte[] seed, int... path) throws Exception {
    byte[] i = hmac("ed25519 seed".getBytes("UTF-8"), seed);
    for (int step : path) {
      byte[] data = new byte[37]; System.arraycopy(i, 0, data, 1, 32); index(data, step);
      i = hmac(Arrays.copyOfRange(i, 32, 64), data); Arrays.fill(data, (byte) 0);
    }
    byte[] key = Arrays.copyOf(i, 32); Arrays.fill(i, (byte) 0);
    return key;
  }

  private static void index(byte[] data, int step) { for (int k = 0; k < 4; k++) data[33 + k] = (byte) (step >>> (24 - 8 * k)); }

  private static byte[] bytes32(BigInteger x) {
    byte[] raw = x.toByteArray(), out = new byte[32]; int len = Math.min(32, raw.length);
    System.arraycopy(raw, raw.length - len, out, 32 - len, len);
    return out;
  }
}
