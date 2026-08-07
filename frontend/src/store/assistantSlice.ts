import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  updatedFields?: Record<string, string>; // form fields changed by this AI message
}

export interface BonusResults {
  completeness: null | Record<string, unknown>;
  rootCause: null | Record<string, unknown>;
  duplicate: null | Record<string, unknown>;
  capa: null | Record<string, unknown>;
  summary: null | string;
  risk: null | Record<string, unknown>;
}

export interface AssistantState {
  uploadStatus: 'idle' | 'uploading' | 'analyzing' | 'complete' | 'error';
  extractionProgress: number; // 0 to 100
  messages: ChatMessage[];
  missingFields: string[]; // field names that the LLM could not extract
  bonusResults: BonusResults;
  bonusLoading: Record<string, boolean>;
}

const initialState: AssistantState = {
  uploadStatus: 'idle',
  extractionProgress: 0,
  messages: [],
  missingFields: [],
  bonusResults: {
    completeness: null,
    rootCause: null,
    duplicate: null,
    capa: null,
    summary: null,
    risk: null,
  },
  bonusLoading: {},
};

export const assistantSlice = createSlice({
  name: 'assistant',
  initialState,
  reducers: {
    setUploadStatus: (state, action: PayloadAction<AssistantState['uploadStatus']>) => {
      state.uploadStatus = action.payload;
    },
    setExtractionProgress: (state, action: PayloadAction<number>) => {
      state.extractionProgress = action.payload;
    },
    addMessage: (state, action: PayloadAction<Omit<ChatMessage, 'id'>>) => {
      state.messages.push({
        ...action.payload,
        id: Date.now().toString(),
      });
    },
    setMissingFields: (state, action: PayloadAction<string[]>) => {
      state.missingFields = action.payload;
    },
    setBonusResult: (
      state,
      action: PayloadAction<{ key: keyof BonusResults; value: BonusResults[keyof BonusResults] }>
    ) => {
      (state.bonusResults[action.payload.key] as BonusResults[keyof BonusResults]) = action.payload.value;
    },
    setBonusLoading: (state, action: PayloadAction<{ key: string; loading: boolean }>) => {
      state.bonusLoading[action.payload.key] = action.payload.loading;
    },
    resetAssistant: () => initialState,
  },
});

export const {
  setUploadStatus,
  setExtractionProgress,
  addMessage,
  setMissingFields,
  setBonusResult,
  setBonusLoading,
  resetAssistant,
} = assistantSlice.actions;

export default assistantSlice.reducer;
