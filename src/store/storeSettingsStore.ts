import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

type StoreSettingsState = {
  storeName: string;
  storeAddress: string;
  storePhone: string;
  storeInstagram: string;
  setStoreName: (name: string) => void;
  setStoreAddress: (address: string) => void;
  setStorePhone: (phone: string) => void;
  setStoreInstagram: (instagram: string) => void;
};

export const useStoreSettingsStore = create<StoreSettingsState>()(
  persist(
    (set) => ({
      storeName: 'Nafcaff',
      storeAddress: 'Jl. Sidomulyo No.83, Singosari',
      storePhone: '081335030157',
      storeInstagram: '@nafcaff',
      setStoreName: (name) => set({ storeName: name }),
      setStoreAddress: (address) => set({ storeAddress: address }),
      setStorePhone: (phone) => set({ storePhone: phone }),
      setStoreInstagram: (instagram) => set({ storeInstagram: instagram }),
    }),
    {
      name: 'pos-store-settings',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
