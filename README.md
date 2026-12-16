# FoundFrame model files

This branch only holds model files for FoundFrame's on-device diffusion upscaler. The deploy workflow copies `resshift/` into the site at `/foundframe/models/resshift/`. Nothing here is built.

- `resshift/`: ResShift v3 (realsrx4, 4 steps) by Zongsheng Yue, Jianyi Wang and Chen Change Loy (https://github.com/zsyOAOA/ResShift), with its VQGAN f4 autoencoder, converted to one fp16 ONNX graph (inputs `lq`, `n0`..`n3`, output `sr`) and split into parts under 100 MB. S-Lab License 1.0, non-commercial use only: see `resshift/LICENSE-ResShift.txt`.
