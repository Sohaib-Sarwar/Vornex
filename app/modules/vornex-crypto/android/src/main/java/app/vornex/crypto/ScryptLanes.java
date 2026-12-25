package app.vornex.crypto;

import java.util.Arrays;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

/**
 * The slow middle step of scrypt (RFC 7914, section 5), one lane per processor core.
 * scrypt's p lanes do not depend on each other, so doing them side by side gives the same answer
 * sooner. An attacker's work for one guess stays the same.
 */
final class ScryptLanes {
  private ScryptLanes() {}

  /** Mixes every 128*r-byte lane of `blocks` in place. */
  static void mixAll(final byte[] blocks, final int n, final int r) throws Exception {
    if (n < 2 || (n & (n - 1)) != 0 || r < 1 || blocks.length % (128 * r) != 0) throw new IllegalArgumentException("Bad scrypt settings");
    final int size = 128 * r, lanes = blocks.length / size;
    ExecutorService pool = Executors.newFixedThreadPool(Math.max(1, Math.min(lanes, Runtime.getRuntime().availableProcessors())));
    try {
      List<Future<?>> jobs = new ArrayList<>();
      for (int i = 0; i < lanes; i++) { final int at = i * size; jobs.add(pool.submit(() -> mix(blocks, at, n, r))); }
      for (Future<?> job : jobs) job.get();
    } finally {
      pool.shutdownNow();
    }
  }

  private static void mix(byte[] b, int at, int n, int r) {
    final int words = 32 * r;
    int[] x = new int[words], y = new int[words], v = new int[n * words];
    for (int i = 0; i < words; i++) { int k = at + i * 4; x[i] = (b[k] & 255) | (b[k + 1] & 255) << 8 | (b[k + 2] & 255) << 16 | (b[k + 3] & 255) << 24; }
    for (int i = 0; i < n; i++) {
      System.arraycopy(x, 0, v, i * words, words);
      blockMix(x, y, r); int[] t = x; x = y; y = t;
    }
    for (int i = 0; i < n; i++) {
      int from = (x[words - 16] & (n - 1)) * words;
      for (int k = 0; k < words; k++) x[k] ^= v[from + k];
      blockMix(x, y, r); int[] t = x; x = y; y = t;
    }
    for (int i = 0; i < words; i++) { int k = at + i * 4, w = x[i]; b[k] = (byte) w; b[k + 1] = (byte) (w >>> 8); b[k + 2] = (byte) (w >>> 16); b[k + 3] = (byte) (w >>> 24); }
    Arrays.fill(x, 0); Arrays.fill(y, 0); Arrays.fill(v, 0);
  }

  /** Salsa20/8 over each 64-byte piece: even results go to the first half of `out`, odd ones to the second. */
  private static void blockMix(int[] in, int[] out, int r) {
    int p = 32 * r - 16;
    int s0 = in[p], s1 = in[p + 1], s2 = in[p + 2], s3 = in[p + 3], s4 = in[p + 4], s5 = in[p + 5], s6 = in[p + 6], s7 = in[p + 7];
    int s8 = in[p + 8], s9 = in[p + 9], s10 = in[p + 10], s11 = in[p + 11], s12 = in[p + 12], s13 = in[p + 13], s14 = in[p + 14], s15 = in[p + 15];
    for (int i = 0; i < 2 * r; i++) {
      int q = i * 16;
      int a0 = s0 ^= in[q], a1 = s1 ^= in[q + 1], a2 = s2 ^= in[q + 2], a3 = s3 ^= in[q + 3], a4 = s4 ^= in[q + 4], a5 = s5 ^= in[q + 5], a6 = s6 ^= in[q + 6], a7 = s7 ^= in[q + 7];
      int a8 = s8 ^= in[q + 8], a9 = s9 ^= in[q + 9], a10 = s10 ^= in[q + 10], a11 = s11 ^= in[q + 11], a12 = s12 ^= in[q + 12], a13 = s13 ^= in[q + 13], a14 = s14 ^= in[q + 14], a15 = s15 ^= in[q + 15];
      for (int round = 0; round < 4; round++) {
        a4 ^= Integer.rotateLeft(a0 + a12, 7); a8 ^= Integer.rotateLeft(a4 + a0, 9); a12 ^= Integer.rotateLeft(a8 + a4, 13); a0 ^= Integer.rotateLeft(a12 + a8, 18);
        a9 ^= Integer.rotateLeft(a5 + a1, 7); a13 ^= Integer.rotateLeft(a9 + a5, 9); a1 ^= Integer.rotateLeft(a13 + a9, 13); a5 ^= Integer.rotateLeft(a1 + a13, 18);
        a14 ^= Integer.rotateLeft(a10 + a6, 7); a2 ^= Integer.rotateLeft(a14 + a10, 9); a6 ^= Integer.rotateLeft(a2 + a14, 13); a10 ^= Integer.rotateLeft(a6 + a2, 18);
        a3 ^= Integer.rotateLeft(a15 + a11, 7); a7 ^= Integer.rotateLeft(a3 + a15, 9); a11 ^= Integer.rotateLeft(a7 + a3, 13); a15 ^= Integer.rotateLeft(a11 + a7, 18);
        a1 ^= Integer.rotateLeft(a0 + a3, 7); a2 ^= Integer.rotateLeft(a1 + a0, 9); a3 ^= Integer.rotateLeft(a2 + a1, 13); a0 ^= Integer.rotateLeft(a3 + a2, 18);
        a6 ^= Integer.rotateLeft(a5 + a4, 7); a7 ^= Integer.rotateLeft(a6 + a5, 9); a4 ^= Integer.rotateLeft(a7 + a6, 13); a5 ^= Integer.rotateLeft(a4 + a7, 18);
        a11 ^= Integer.rotateLeft(a10 + a9, 7); a8 ^= Integer.rotateLeft(a11 + a10, 9); a9 ^= Integer.rotateLeft(a8 + a11, 13); a10 ^= Integer.rotateLeft(a9 + a8, 18);
        a12 ^= Integer.rotateLeft(a15 + a14, 7); a13 ^= Integer.rotateLeft(a12 + a15, 9); a14 ^= Integer.rotateLeft(a13 + a12, 13); a15 ^= Integer.rotateLeft(a14 + a13, 18);
      }
      int o = ((i >> 1) + (i & 1) * r) * 16;
      out[o] = s0 += a0; out[o + 1] = s1 += a1; out[o + 2] = s2 += a2; out[o + 3] = s3 += a3; out[o + 4] = s4 += a4; out[o + 5] = s5 += a5; out[o + 6] = s6 += a6; out[o + 7] = s7 += a7;
      out[o + 8] = s8 += a8; out[o + 9] = s9 += a9; out[o + 10] = s10 += a10; out[o + 11] = s11 += a11; out[o + 12] = s12 += a12; out[o + 13] = s13 += a13; out[o + 14] = s14 += a14; out[o + 15] = s15 += a15;
    }
  }
}
