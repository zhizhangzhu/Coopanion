/** Native terminal World templates and the matching system-prompt preview. */
import { fileURLToPath } from 'node:url';
import type { World, WorldPrefixContext, PrefixSegment } from 'cortico/core/types.ts';
const templates: Record<string, string> = {
  'desktop-pet': fileURLToPath(new URL('./prompts/desktop-pet.en.md', import.meta.url)),
  console: fileURLToPath(new URL('./prompts/console.en.md', import.meta.url)),
};
export function withTerminalPrompts(world: World): World {
  const path = templates[world.id];
  if (!path || !world.webUi) return world;
  const webUi = world.webUi.bind(world);
  return new Proxy(world, { get(target, key) {
    if (key === 'webUi') return (...args: Parameters<NonNullable<World['webUi']>>) => {
      const declaration = webUi(...args);
      return { ...declaration, promptDocs: declaration.promptDocs?.map(doc => doc.role === 'envPrompt' ? { ...doc, path } : doc) };
    };
    const value = Reflect.get(target, key, target);
    return typeof value === 'function' ? value.bind(target) : value;
  } });
}
export function terminalPromptSegments(persona: string, worlds: WorldPrefixContext[]): PrefixSegment[] {
  return [
    ...(persona ? [{ title: 'AstrBot', text: persona }] : []),
    ...worlds.filter(world => world.id !== 'console' && world.envPrompt).map(world => ({ title: world.id, text: '\n\n'+world.envPrompt, sourceKey: world.sourceKey })),
  ];
}
