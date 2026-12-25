package app.vornex.crypto

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.bouncycastle.crypto.digests.SHA512Digest
import org.bouncycastle.crypto.generators.PKCS5S2ParametersGenerator
import org.bouncycastle.crypto.generators.SCrypt
import org.bouncycastle.crypto.params.KeyParameter
import org.bouncycastle.util.encoders.Hex

/** The two slow steps, run natively. Same output as the JavaScript versions. Bytes travel as hex. */
class VornexCryptoModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("VornexCrypto")

    AsyncFunction("scrypt") { secret: String, salt: String, n: Int, r: Int, p: Int ->
      Hex.toHexString(SCrypt.generate(Hex.decode(secret), Hex.decode(salt), n, r, p, 32))
    }

    AsyncFunction("seed") { phrase: String ->
      val gen = PKCS5S2ParametersGenerator(SHA512Digest())
      gen.init(phrase.toByteArray(Charsets.UTF_8), "mnemonic".toByteArray(Charsets.UTF_8), 2048)
      Hex.toHexString((gen.generateDerivedParameters(512) as KeyParameter).key)
    }
  }
}
