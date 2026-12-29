import api from "./index.cjs";
export const {
  INTEROP_NOTICE,
  listCrmAdapters,
  getCrmAdapter,
  buildNormalizedScopeLines,
  exportToCrmJson,
  exportToCrmCsv,
  buildWebhookPayload,
  importFromCrmCsv,
} = api;
