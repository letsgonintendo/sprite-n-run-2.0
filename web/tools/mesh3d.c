// V18 3D-Renderer: Dreiecks-Mesh mit Textur + Z-Buffer.
// stdin binaer: int32 mw,mh,frameW,frameH,nFrames,nTris
//   uint8 tex[mh][mw][4]
//   pro Frame: float tris[nTris][3][4]  (x,y,z,shade) + uv[nTris][3][2]
// stdout: uint8 frames[nFrames][frameH][frameW][4]
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
int main(void) {
  int hdr[6];
  if (fread(hdr, 4, 6, stdin) != 6) return 1;
  int mw = hdr[0], mh = hdr[1], fw = hdr[2], fh = hdr[3], nf = hdr[4], nt = hdr[5];
  unsigned char *tex = malloc((size_t)mw * mh * 4);
  if (fread(tex, 1, (size_t)mw * mh * 4, stdin) != (size_t)mw * mh * 4) return 1;
  unsigned char *out = calloc((size_t)fw * fh * 4, 1);
  float *zbuf = malloc((size_t)fw * fh * sizeof(float));
  float *tris = malloc((size_t)nt * 3 * 4 * sizeof(float));
  float *uvs = malloc((size_t)nt * 3 * 2 * sizeof(float));
  for (int f = 0; f < nf; f++) {
    if (fread(tris, sizeof(float), (size_t)nt * 12, stdin) != (size_t)nt * 12) return 1;
    if (fread(uvs, sizeof(float), (size_t)nt * 6, stdin) != (size_t)nt * 6) return 1;
    memset(out, 0, (size_t)fw * fh * 4);
    for (int i = 0; i < fw * fh; i++) zbuf[i] = -1e9f;
    for (int t = 0; t < nt; t++) {
      float *v = tris + (size_t)t * 12, *uv = uvs + (size_t)t * 6;
      float den = (v[5] - v[9]) * (v[0] - v[8]) + (v[8] - v[4]) * (v[1] - v[9]);
      if (fabsf(den) < 1e-6f) continue;
      int x0 = (int)floorf(fminf(v[0], fminf(v[4], v[8])));
      int x1 = (int)ceilf(fmaxf(v[0], fmaxf(v[4], v[8])));
      int y0 = (int)floorf(fminf(v[1], fminf(v[5], v[9])));
      int y1 = (int)ceilf(fmaxf(v[1], fmaxf(v[5], v[9])));
      if (x0 < 0) x0 = 0; if (y0 < 0) y0 = 0;
      if (x1 >= fw) x1 = fw - 1; if (y1 >= fh) y1 = fh - 1;
      for (int yy = y0; yy <= y1; yy++) for (int xx = x0; xx <= x1; xx++) {
        float w0 = ((v[5] - v[9]) * (xx - v[8]) + (v[8] - v[4]) * (yy - v[9])) / den;
        float w1 = ((v[9] - v[1]) * (xx - v[8]) + (v[0] - v[8]) * (yy - v[9])) / den;
        float w2 = 1 - w0 - w1;
        if (w0 < -0.02f || w1 < -0.02f || w2 < -0.02f) continue;
        float z = w0 * v[2] + w1 * v[6] + w2 * v[10];
        int idx = yy * fw + xx;
        if (z <= zbuf[idx]) continue;
        float u = w0 * uv[0] + w1 * uv[2] + w2 * uv[4];
        float vv = w0 * uv[1] + w1 * uv[3] + w2 * uv[5];
        int iu = (int)lroundf(u), iv = (int)lroundf(vv);
        if (iu < 0 || iu >= mw || iv < 0 || iv >= mh) continue;
        unsigned char *sp = tex + ((size_t)iv * mw + iu) * 4;
        if (sp[3] == 0) continue;
        float shade = w0 * v[3] + w1 * v[7] + w2 * v[11];
        unsigned char *op = out + (size_t)idx * 4;
        op[0] = (unsigned char)fminf(255, sp[0] * shade);
        op[1] = (unsigned char)fminf(255, sp[1] * shade);
        op[2] = (unsigned char)fminf(255, sp[2] * shade);
        op[3] = 255;
        zbuf[idx] = z;
      }
    }
    fwrite(out, 1, (size_t)fw * fh * 4, stdout);
  }
  return 0;
}
