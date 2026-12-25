import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { closeWithChip, openWithChip } from './native';

/**
 * Fingerprint unlock. The phrase is saved a second time under an Android Keystore key that the
 * phone's secure hardware releases only after a real fingerprint match. The app cannot skip that
 * check, and adding a new fingerprint to the phone destroys the key. What is saved is itself
 * encrypted with the chip key (Knox Vault on a Galaxy S24), so breaking one of the two is not enough.
 */
const SLOT = 'vornex.quick';
const options = (prompt: string) => ({ requireAuthentication: true, authenticationPrompt: prompt, keychainService: 'vornex-quick' });

/** Why fingerprint unlock can't be used here, or null when it can. */
export async function quickProblem(): Promise<string | null> {
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return 'Only in the installed app';
  if (!(await LocalAuthentication.hasHardwareAsync())) return 'Not on this phone';
  if (!SecureStore.canUseBiometricAuthentication() || !(await LocalAuthentication.isEnrolledAsync())) return 'Add one in phone settings';
  return null;
}
export const quickReady = async (): Promise<boolean> => (await quickProblem()) === null;
export const saveQuick = async (phrase: string) => SecureStore.setItemAsync(SLOT, await closeWithChip(phrase), options('Turn on fingerprint unlock'));
export const readQuick = async () => {
  const saved = await SecureStore.getItemAsync(SLOT, options('Unlock Vornex'));
  return saved && openWithChip(saved);
};
export const dropQuick = () => SecureStore.deleteItemAsync(SLOT, { keychainService: 'vornex-quick' });

/** Asked before money moves, when fingerprint unlock is on. The PIN of the phone is accepted too. */
export const confirmPerson = async (reason: string): Promise<boolean> =>
  (await LocalAuthentication.authenticateAsync({ promptMessage: reason, biometricsSecurityLevel: 'strong' })).success;
