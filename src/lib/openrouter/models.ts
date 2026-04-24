import { orJson } from './client';
import type { OpenRouterModel, OpenRouterModelsResponse } from './types';
import type { ModelCapability } from '@/stores/useModelStore';

/** 拉取全量模型目录（公开端点，不需要 Key） */
export async function fetchModels(): Promise<OpenRouterModel[]> {
  const resp = await orJson<OpenRouterModelsResponse>('/models');
  return resp.data ?? [];
}

/** 判断模型是否具备某种能力 */
export function hasCapability(model: OpenRouterModel, capability: ModelCapability): boolean {
  const arch = model.architecture;
  if (!arch) {
    // 无 architecture 信息时，退化到模型 id 判断
    const idLower = model.id.toLowerCase();
    if (capability === 'text-to-image' || capability === 'image-to-image') {
      return /image|dall-?e|flux|sdxl|stable-?diffusion|midjourney/.test(idLower);
    }
    return capability === 'chat';
  }

  const inputs = arch.input_modalities ?? inferModalitiesFromString(arch.modality, 'input');
  const outputs = arch.output_modalities ?? inferModalitiesFromString(arch.modality, 'output');

  switch (capability) {
    case 'text-to-image':
      return outputs.includes('image');
    case 'image-to-image':
      return inputs.includes('image') && outputs.includes('image');
    case 'vision':
      return inputs.includes('image') && outputs.includes('text');
    case 'chat':
      return outputs.includes('text');
    default:
      return false;
  }
}

/** 从 "text+image->text" 形式的 modality 字符串推断输入/输出 */
function inferModalitiesFromString(
  modality: string | undefined,
  which: 'input' | 'output'
): string[] {
  if (!modality) return [];
  const parts = modality.split('->');
  if (parts.length !== 2) return [];
  const target = which === 'input' ? parts[0] : parts[1];
  return target.split('+').map((s) => s.trim().toLowerCase());
}

/** 过滤模型 */
export function filterModelsByCapability(
  models: OpenRouterModel[],
  capability: ModelCapability
): OpenRouterModel[] {
  return models.filter((m) => hasCapability(m, capability));
}

/** 取单图成本（美元） */
export function getImageUnitCost(model: OpenRouterModel): number | undefined {
  const p = model.pricing?.image;
  if (!p) return undefined;
  const n = Number(p);
  return Number.isFinite(n) ? n : undefined;
}
