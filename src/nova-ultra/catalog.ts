// NOVA Studio Ultra: isolated routing contract. No paid service is invoked here.
export type StudioEngine = "remotion" | "python" | "blender" | "external";
export const studioModes = {
  cinema: { title: "NOVA Cinema", engine: "remotion", state: "existing", source: "CinematicDemo" },
  stickman: { title: "NOVA Stickman", engine: "remotion", state: "prototype", source: "NovaStickman" },
  nour: { title: "NOVA Nour", engine: "remotion", state: "prototype", source: "NovaNour" },
  chalk: { title: "NOVA Chalk", engine: "python", state: "requires-adapter", source: "mk-tabasheer-motion" },
  documentary: { title: "NOVA Documentary", engine: "remotion", state: "requires-adapter", source: "documentary-explainer-video" },
  threeD: { title: "NOVA 3D", engine: "blender", state: "requires-adapter", source: "Blender/Three.js" },
  motion: { title: "NOVA Motion", engine: "remotion", state: "requires-adapter", source: "Motion graphics" },
  reels: { title: "NOVA Reels", engine: "remotion", state: "requires-adapter", source: "Short-form timeline" },
} as const;
export type StudioMode = keyof typeof studioModes;
export type StudioRequest = {
  mode: StudioMode; topic: string; language: "ar" | "en"; durationSeconds: number;
  format: "portrait" | "landscape" | "square"; budgetMode: "local" | "paid-opt-in";
};
export function planProduction(request: StudioRequest) {
  if (!Object.prototype.hasOwnProperty.call(studioModes, request.mode)) throw new Error("Unknown studio mode");
  if (typeof request.topic !== "string" || !request.topic.trim()) throw new Error("Topic is required");
  if (!Number.isInteger(request.durationSeconds) || request.durationSeconds < 5 || request.durationSeconds > 600) throw new Error("Duration must be 5–600 seconds");
  if (!["ar", "en"].includes(request.language)) throw new Error("Invalid language");
  if (!["portrait", "landscape", "square"].includes(request.format)) throw new Error("Invalid format");
  if (!["local", "paid-opt-in"].includes(request.budgetMode)) throw new Error("Invalid budget mode");
  const dimensions = request.format === "portrait" ? {width:1080,height:1920} : request.format === "landscape" ? {width:1920,height:1080} : {width:1080,height:1080};
  const mode = studioModes[request.mode];
  return { ...request, ...dimensions, fps: 30, durationInFrames: request.durationSeconds * 30,
    modeInfo: mode, canDispatch: mode.state === "existing" || mode.state === "prototype",
    stages: ["research-if-needed", "script", "storyboard", "voice", "word-alignment", "assets", "render", "quality-check", "export"],
    paidCallsAllowed: request.budgetMode === "paid-opt-in" };
}
