import { Platform } from "react-native";

export async function obtainGoogleIdToken(): Promise<string | null> {
  const clientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();
  if (Platform.OS !== "android" || !clientId) throw new Error("O acesso pelo Google ainda não está configurado neste aplicativo.");
  try {
    const { GoogleOneTapSignIn, isNoSavedCredentialFoundResponse, isSuccessResponse, isCancelledResponse } = await import("react-native-nitro-google-signin");
    GoogleOneTapSignIn.configure({ webClientId: clientId });
    await GoogleOneTapSignIn.checkPlayServices();
    let result = await GoogleOneTapSignIn.signIn();
    if (isNoSavedCredentialFoundResponse(result)) result = await GoogleOneTapSignIn.createAccount();
    if (isNoSavedCredentialFoundResponse(result)) result = await GoogleOneTapSignIn.presentExplicitSignIn();
    if (isCancelledResponse(result)) return null;
    if (!isSuccessResponse(result) || !result.data.idToken) throw new Error("Não foi possível entrar com o Google. Tente novamente.");
    return result.data.idToken;
  } catch (error) {
    if (error instanceof Error && error.message.includes("Google")) throw error;
    throw new Error("Não foi possível abrir o Google. Verifique sua conexão e use uma versão de desenvolvimento do aplicativo.");
  }
}
