package app.vornex.crypto

import android.content.pm.PackageManager
import android.os.Build
import android.os.SystemClock
import android.provider.Settings
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyInfo
import android.security.keystore.KeyProperties
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.bouncycastle.crypto.digests.SHA256Digest
import org.bouncycastle.crypto.digests.SHA512Digest
import org.bouncycastle.crypto.generators.PKCS5S2ParametersGenerator
import org.bouncycastle.crypto.params.KeyParameter
import org.bouncycastle.util.encoders.Hex
import java.security.KeyStore
import javax.crypto.KeyGenerator
import javax.crypto.Mac
import javax.crypto.SecretKey
import javax.crypto.SecretKeyFactory

private const val STORE = "AndroidKeyStore"
private const val ALIAS = "vornex.chip"

class ChipKeyMissing : CodedException("The key in the secure chip is gone")

/** The slow steps, and the parts that need Android's secure hardware. Bytes travel as hex. */
class VornexCryptoModule : Module() {
  private fun key(): SecretKey? = KeyStore.getInstance(STORE).apply { load(null) }.getKey(ALIAS, null) as SecretKey?

  /** Made inside the phone's secure hardware, where it stays: Android has no way to read it out. */
  private fun makeKey(): SecretKey {
    val context = appContext.reactContext
    val separate = Build.VERSION.SDK_INT >= 28 && context?.packageManager?.hasSystemFeature(PackageManager.FEATURE_STRONGBOX_KEYSTORE) == true
    fun make(strongBox: Boolean): SecretKey {
      val spec = KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_SIGN).setKeySize(256)
      if (strongBox && Build.VERSION.SDK_INT >= 28) spec.setIsStrongBoxBacked(true)
      return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_HMAC_SHA256, STORE).run { init(spec.build()); generateKey() }
    }
    if (separate) try { return make(true) } catch (_: Exception) { } // some phones announce a StrongBox that then refuses
    return make(false)
  }

  override fun definition() = ModuleDefinition {
    Name("VornexCrypto")

    AsyncFunction("scrypt") { secret: String, salt: String, n: Int, r: Int, p: Int ->
      // RFC 7914: PBKDF2, then the slow lanes side by side, then PBKDF2 again
      fun pbkdf2(salted: ByteArray, bytes: Int) = PKCS5S2ParametersGenerator(SHA256Digest()).run {
        init(Hex.decode(secret), salted, 1); (generateDerivedMacParameters(bytes * 8) as KeyParameter).key
      }
      val lanes = pbkdf2(Hex.decode(salt), p * 128 * r)
      ScryptLanes.mixAll(lanes, n, r)
      Hex.toHexString(pbkdf2(lanes, 32)).also { lanes.fill(0) }
    }

    /** BIP-39: the phrase becomes a seed, and the seed becomes a private and a public key for each network. */
    AsyncFunction("keys") { phrase: String ->
      val gen = PKCS5S2ParametersGenerator(SHA512Digest())
      gen.init(phrase.toByteArray(Charsets.UTF_8), "mnemonic".toByteArray(Charsets.UTF_8), 2048)
      val seed = (gen.generateDerivedParameters(512) as KeyParameter).key
      WalletKeys.derive(seed).map { Hex.toHexString(it) }.also { seed.fill(0) }
    }

    /** HMAC-SHA256 under the chip's key. `fresh` starts a new wallet with a new key. */
    AsyncFunction("bind") { data: String, fresh: Boolean ->
      val k = if (fresh) makeKey() else key() ?: throw ChipKeyMissing()
      Hex.toHexString(Mac.getInstance("HmacSHA256").run { init(k); doFinal(Hex.decode(data)) })
    }

    /** Without this key the saved vault can never be opened again, even with the PIN. */
    AsyncFunction("forget") { KeyStore.getInstance(STORE).apply { load(null) }.deleteEntry(ALIAS) }

    /** Where the key lives: a separate chip, the processor's protected area, or plain software. */
    AsyncFunction("guard") {
      val k = key() ?: return@AsyncFunction "none"
      val info = SecretKeyFactory.getInstance(k.algorithm, STORE).getKeySpec(k, KeyInfo::class.java) as KeyInfo
      if (Build.VERSION.SDK_INT >= 31) when (info.securityLevel) {
        KeyProperties.SECURITY_LEVEL_STRONGBOX -> "strongbox"
        KeyProperties.SECURITY_LEVEL_TRUSTED_ENVIRONMENT, KeyProperties.SECURITY_LEVEL_UNKNOWN_SECURE -> "tee"
        else -> "software"
      } else @Suppress("DEPRECATION") if (info.isInsideSecureHardware) "tee" else "software"
    }

    /** Time since the phone started. Changing the date in Settings does not move it. */
    AsyncFunction("uptime") {
      val boots = Settings.Global.getInt(appContext.reactContext?.contentResolver, Settings.Global.BOOT_COUNT, 0)
      mapOf("boot" to boots, "ms" to SystemClock.elapsedRealtime().toDouble())
    }

    OnActivityEntersForeground {
      val activity = appContext.currentActivity ?: return@OnActivityEntersForeground
      if (Build.VERSION.SDK_INT >= 31) activity.runOnUiThread { activity.window.setHideOverlayWindows(true) }
    }
  }
}
