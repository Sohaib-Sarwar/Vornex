import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

/**
 * Fingerprint unlock. The phrase is saved a second time under an Android Keystore key that the
 * phone's secure hardware releases only after a real fingerprint match. The app cannot skip that
 * check, and adding a new fingerprint to the phone destroys the key.
 */
const SLOT = 'vornex.quick';
const options = (prompt: string) => ({ requireAuthentication: true, authenticationPrompt: prompt, keychainService: 'vornex-quick' });

export async function quickReady(): Promise<boolean> {
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return false; // Expo Go cannot do it
  return SecureStore.canUseBiometricAuthentication() && (await LocalAuthentication.isEnrolledAsync());
}
export const saveQuick = (phrase: string) => SecureStore.setItemAsync(SLOT, phrase, options('Turn on fingerprint unlock'));
export const readQuick = () => SecureStore.getItemAsync(SLOT, options('Unlock Vornex'));
export const dropQuick = () => SecureStore.deleteItemAsync(SLOT, { keychainService: 'vornex-quick' });

/** Asked before money moves, when fingerprint unlock is on. The PIN of the phone is accepted too. */
export const confirmPerson = async (reason: string): Promise<boolean> =>
  (await LocalAuthentication.authenticateAsync({ promptMessage: reason, biometricsSecurityLevel: 'strong' })).success;
