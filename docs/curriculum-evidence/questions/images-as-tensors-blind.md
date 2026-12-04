# Independent answers for images-as-tensors

Seed 1. Written from displayed prompts, options, and attached lesson-only context before opening keyed fields.

- `iat-grid-basics` — a. One brightness per location.
- `iat-grid-self-explain` — a. Zero-based row then column selects second row fourth column.
- `iat-pixel-count` — 39=13×3.
- `iat-grid-index` — a. (0,0).
- `iat-grid-size` — a. Rows then columns give (600,800).
- `iat-grid-bytes` — 68 bytes=17×4×1.
- `iat-depth-grid` — a. (12,20).
- `iat-layout-basics` — a. Channels,height,width.
- `iat-layout-self-explain` — a. Select channel 0 at each (r,c).
- `iat-values-count` — 66=11×2×3.
- `iat-chw-height` — 14; new dimensions (3,14,21).
- `iat-reshape-trap` — a. Reshape preserves flat order and regroups interleaved RGB entries.
- `iat-batch-count` — 324=6×3×2×9.
- `iat-depth-layout` — a. (1,6,9).
- `iat-scale-basics` — a. float(value)/255.
- `iat-scale-self-explain` — a. Centered difference is zero.
- `iat-rescale-value` — .6=153/255.
- `iat-standard-value` — .4=(.6−.5)/.25.
- `iat-pretrained` — a. Standardize once using training-channel statistics.
- `iat-robot-scale` — 1=(.6−.4)/.2.
- `iat-explain-pipeline` — Permute axes (2,0,1) so out[c,h,w]=in[h,w,c], then add leading size-one axis giving (1,3,480,640). Reshape alone regroups flat interleaved triples and does not gather each color plane.
- `iat-recall-grid-say` — One brightness per pixel; axes count rows (height) then columns (width).
- `iat-recall-grid-contrast` — b. Height,width.
- `iat-recall-grid-formula` — H*W.
- `iat-recall-layout-say` — HWC=height,width,channels and CHW=channels,height,width. Transposition preserves each pixel's channel value at the corresponding row/column.
- `iat-recall-layout-contrast` — c. Move channel first, preserve height,width.
- `iat-recall-layout-formula` — 2,0,1.
- `iat-recall-normalize-say` — Convert to float, divide by 255. For each channel subtract training mean then divide by training SD of the rescaled values.
- `iat-recall-normalize-contrast` — a. Channel-specific centering and division by standard deviation.
- `iat-recall-normalize-formula` — (x-m_c)/s_c.
- `iat-grid-row-from-index` — 101, first entry in second row.
- `iat-rgba-channel-axis` — 162=3×6×9.
- `iat-batch-pixels-from-shape` — 6=5×2×7−4×2×8.
- `iat-blue-plane-read` — 13=55−42.
- `iat-standardise-from-uint8` — .4=(204/255−.7)/.25.
