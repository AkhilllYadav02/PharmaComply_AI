import { configureStore } from '@reduxjs/toolkit';
import formReducer from './formSlice';
import assistantReducer from './assistantSlice';

export const store = configureStore({
  reducer: {
    form: formReducer,
    assistant: assistantReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
