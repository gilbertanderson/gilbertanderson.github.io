# Converts ResShift v3 (4x real-world super-resolution, 4 diffusion steps) into the
# single fp16 ONNX graph FoundFrame's upscaler runs, then splits it into parts.
#
#   git clone --depth 1 https://github.com/zsyOAOA/ResShift /tmp/resshift
#   curl -LO https://github.com/zsyOAOA/ResShift/releases/download/v2.0/resshift_realsrx4_s4_v3.pth
#   curl -LO https://github.com/zsyOAOA/ResShift/releases/download/v2.0/autoencoder_vq_f4.pth
#   pip install torch onnx onnxscript onnxconverter-common omegaconf einops timm loralib
#   python scripts/export-upscaler.py /tmp/resshift . out/
#
# Inputs: lq [1,3,64,64] in 0..1 and n0..n3 [1,3,64,64] standard normal noise.
# Output: sr [1,3,256,256] in 0..1. The sampler (prior sample, 4 posterior steps)
# is unrolled into the graph, so the browser only feeds a tile and its noise.
import os, sys, json, hashlib
import numpy as np, torch, torch.nn.functional as F

repo, weights, out = sys.argv[1], sys.argv[2], sys.argv[3]
sys.path.insert(0, repo)
from omegaconf import OmegaConf
from utils import util_common, util_net
from onnxconverter_common import float16
import onnx

cfg = OmegaConf.load(os.path.join(repo, 'configs/realsr_swinunet_realesrgan256_journal.yaml'))
def load(target, params, ckpt):
    m = util_common.get_obj_from_str(target)(**params)
    st = torch.load(os.path.join(weights, ckpt), map_location='cpu', weights_only=True)
    util_net.reload_model(m, st.get('state_dict', st))
    return m.eval()
unet = load(cfg.model.target, cfg.model.params, 'resshift_realsrx4_s4_v3.pth')
ae = load(cfg.autoencoder.target, cfg.autoencoder.params, 'autoencoder_vq_f4.pth')
diff = util_common.get_obj_from_str(cfg.diffusion.target)(**cfg.diffusion.params)
T, etas, sqe, k = diff.num_timesteps, diff.etas, diff.sqrt_etas, diff.kappa
c1, c2, lv = diff.posterior_mean_coef1, diff.posterior_mean_coef2, diff.posterior_log_variance_clipped

class Pipe(torch.nn.Module):
    def __init__(s):
        super().__init__(); s.unet, s.ae = unet, ae
    def forward(s, lq, n0, n1, n2, n3):
        y = lq * 2 - 1
        z = s.ae.encode(F.interpolate(y, scale_factor=4, mode='bicubic')) + float(k * sqe[T - 1]) * n0
        noise = [n1, n2, n3]
        for i in range(T - 1, -1, -1):
            x0 = s.unet(z / float(np.sqrt(etas[i] * k ** 2 + 1)), torch.full((1,), i, dtype=torch.int64), lq=y)
            mean = float(c1[i]) * z + float(c2[i]) * x0
            z = mean + float(np.exp(0.5 * lv[i])) * noise[T - 1 - i] if i > 0 else mean
        return (s.ae.decode(z).clamp(-1, 1) + 1) / 2

os.makedirs(out, exist_ok=True)
args = (torch.rand(1, 3, 64, 64), *[torch.randn(1, 3, 64, 64) for _ in range(4)])
fp32 = os.path.join(out, 'resshift-x4.onnx')
with torch.no_grad():
    torch.onnx.export(Pipe().eval(), args, fp32, input_names=['lq', 'n0', 'n1', 'n2', 'n3'], output_names=['sr'], opset_version=18, dynamo=True, external_data=False)
keep32 = ['ArgMin', 'ReduceMean', 'Pow', 'Sqrt', 'Div', 'Softmax', 'LayerNormalization', 'InstanceNormalization', 'GroupNormalization', 'ReduceSumSquare', 'ReduceSum', 'Resize']
data = float16.convert_float_to_float16(onnx.load(fp32), keep_io_types=True, op_block_list=keep32).SerializeToString()
os.remove(fp32)

PART = 90_000_000
parts, sums = [], []
for i in range(0, len(data), PART):
    name = f'resshift-x4-fp16.onnx.part{i // PART}'
    open(os.path.join(out, name), 'wb').write(data[i:i + PART])
    parts.append(name); sums.append(f'{hashlib.sha256(data[i:i + PART]).hexdigest()}  {name}')
json.dump({'model': 'ResShift realsrx4 v3 (4 steps), fp16 ONNX', 'parts': parts, 'bytes': len(data)}, open(os.path.join(out, 'manifest.json'), 'w'), indent=1)
open(os.path.join(out, 'SHA256SUMS'), 'w').write('\n'.join(sums) + '\n')
print(f'{len(data) / 1e6:.0f} MB in {len(parts)} parts')
