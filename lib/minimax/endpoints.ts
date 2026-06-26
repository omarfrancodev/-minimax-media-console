/**
 * Catálogo de endpoints externos de MiniMax usados por la consola.
 */

export const MINIMAX_ENDPOINTS = {
  // Texto
  chatCompletions: "/v1/chat/completions",
  responses: "/v1/responses",
  responsesInputTokens: "/v1/responses/input_tokens",
  models: "/v1/models",
  modelByName: (model: string) => `/v1/models/${model}`,
  anthropicMessages: "/anthropic/v1/messages",
  anthropicCountTokens: "/anthropic/v1/messages/count_tokens",

  // Imagen
  imageGeneration: "/v1/image_generation",

  // Speech / TTS
  t2aV2: "/v1/t2a_v2",
  t2aAsync: "/v1/t2a_async",
  t2aAsyncTask: (taskId: string) => `/v1/t2a_async/${taskId}`,

  // Música
  musicGeneration: "/v1/music_generation",

  // Video
  videoGeneration: "/v1/video_generation",
  videoTask: (taskId: string) => `/v1/video_generation/${taskId}`,
  fileRetrieveContent: "/v1/files/retrieve_content",

  // Files
  filesUpload: "/v1/files/upload",
  filesList: "/v1/files/list",
  filesRetrieve: "/v1/files/retrieve",
  filesDelete: "/v1/files/delete",

  // Voice management
  voiceClone: "/v1/voice_clone",
  voiceDesign: "/v1/voice_design",
} as const;
