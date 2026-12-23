export const AI_PROVIDER = import.meta.env.VITE_AI_PROVIDER === 'selectel' ? 'selectel' : 'openrouter';

export const AI_PROVIDER_NAME = AI_PROVIDER === 'selectel' ? '«ИИ-роутер Selectel»' : 'OpenRouter';
