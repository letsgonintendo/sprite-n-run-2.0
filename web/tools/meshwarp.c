// V18 Mesh-Rasterer: verformtes Dreiecksnetz (feste Topologie) mit
// Textur aus dem Modell fuellen. Vorwaerts-Rasterung: jedes Dreieck
// wird baryzentrisch gefuellt, naechster Pixel (Pixelstil). Dadurch
// kann das Modell nicht reissen, keine Streifen, keine Loecher aus
// Retriangulierung.
// stdin (binaer): int32 mw,mh,gridX,gridY,frameW,frameH,nFrames
//   uint8 source[mh][mw][4]
//   float verts[nFrames][gridY*gridX][2]  (deformiert, Frame-px)
//   float srcVerts[gridY*gridX][2]        (Ruhelage, Frame-px)
//   float ox,oy (Modell-Offset in Frame-px)
// stdout: uint8 frames[nFrames][frameH][frameW][4]
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>

int main(void) {
  int hdr[7];
  if (fread(hdr, 4, 7, stdin) != 7) return 1;
  int mw = hdr[0], mh = hdr[1], gx = hdr[2], gy = hdr[3];
  int fw = hdr[4], fh = hdr[5], nf = hdr[6];
  unsigned char *src = malloc((size_t)mw * mh * 4);
  if (fread(src, 1, (size_t)mw * mh * 4, stdin) != (size_t)mw * mh * 4) return 1;
  int nv = gx * gy;
  float *verts = malloc((size_t)nf * nv * 2 * sizeof(float));
  if (fread(verts, sizeof(float), (size_t)nf * nv * 2, stdin) != (size_t)nf * nv * 2) return 1;
  float *sv = malloc((size_t)nv * 2 * sizeof(float));
  if (fread(sv, sizeof(float), (size_t)nv * 2, stdin) != (size_t)nv * 2) return 1;
  float off[2];
  if (fread(off, sizeof(float), 2, stdin) != 2) return 1;
  unsigned char *out = calloc((size_t)fw * fh * 4, 1);
  for (int f = 0; f < nf; f++) {
    memset(out, 0, (size_t)fw * fh * 4);
    float *V = verts + (size_t)f * nv * 2;
    for (int y = 0; y + 1 < gy; y++) for (int x = 0; x + 1 < gx; x++) {
      int idx[4] = {y * gx + x, y * gx + x + 1, (y + 1) * gx + x, (y + 1) * gx + x + 1};
      int tris[2][3] = {{idx[0], idx[1], idx[2]}, {idx[1], idx[3], idx[2]}};
      for (int t = 0; t < 2; t++) {
        float px[3], py[3], sx[3], sy[3];
        for (int k = 0; k < 3; k++) {
          px[k] = V[tris[t][k] * 2]; py[k] = V[tris[t][k] * 2 + 1];
          sx[k] = sv[tris[t][k] * 2]; sy[k] = sv[tris[t][k] * 2 + 1];
        }
        float den = (py[1] - py[2]) * (px[0] - px[2]) + (px[2] - px[1]) * (py[0] - py[2]);
        if (fabsf(den) < 1e-6f) continue;
        int x0 = (int)floorf(fminf(px[0], fminf(px[1], px[2])));
        int x1 = (int)ceilf(fmaxf(px[0], fmaxf(px[1], px[2])));
        int y0 = (int)floorf(fminf(py[0], fminf(py[1], py[2])));
        int y1 = (int)ceilf(fmaxf(py[0], fmaxf(py[1], py[2])));
        if (x0 < 0) x0 = 0; if (y0 < 0) y0 = 0;
        if (x1 >= fw) x1 = fw - 1; if (y1 >= fh) y1 = fh - 1;
        for (int yy = y0; yy <= y1; yy++) for (int xx = x0; xx <= x1; xx++) {
          float w0 = ((py[1] - py[2]) * (xx - px[2]) + (px[2] - px[1]) * (yy - py[2])) / den;
          float w1 = ((py[2] - py[0]) * (xx - px[2]) + (px[0] - px[2]) * (yy - py[2])) / den;
          float w2 = 1 - w0 - w1;
          if (w0 < -0.02f || w1 < -0.02f || w2 < -0.02f) continue;
          float u = w0 * sx[0] + w1 * sx[1] + w2 * sx[2] - off[0];
          float v = w0 * sy[0] + w1 * sy[1] + w2 * sy[2] - off[1];
          int iu = (int)lroundf(u), iv = (int)lroundf(v);
          if (iu < 0 || iu >= mw || iv < 0 || iv >= mh) continue;
          unsigned char *sp = src + ((size_t)iv * mw + iu) * 4;
          if (sp[3] == 0) continue;
          memcpy(out + ((size_t)yy * fw + xx) * 4, sp, 4);
        }
      }
    }
    fwrite(out, 1, (size_t)fw * fh * 4, stdout);
  }
  return 0;
}
