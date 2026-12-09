# Welcome to your Expo app 👋

## Beta Android e notificações

O aplicativo registra o dispositivo e abre o encontro ao tocar em uma notificação. No momento, o projeto ainda não está vinculado ao Expo/EAS ou ao Firebase: o envio real de push não está ativado. O Expo Go no Android não permite validar push remoto neste SDK; use uma development build ou uma build de teste.

Para preparar um beta: crie ou vincule um projeto Expo/EAS, defina um identificador Android único (`android.package`), cadastre esse aplicativo em um projeto Firebase e configure as credenciais FCM no EAS seguindo a [documentação oficial](https://docs.expo.dev/push-notifications/push-notifications-setup/). Configure o `projectId` do EAS no aplicativo, gere a build e teste em dispositivos reais. Não versione arquivos de credenciais ou chaves privadas. O backend precisa de `Push:Enabled=true` no ambiente que fará os envios.

Antes de distribuir, conclua a configuração do ambiente de homologação, provedor de e-mail, revisão das dependências, validação e remoção de metadados de imagens, tratamento de saída sem internet e testes de ponta a ponta em aparelhos reais. A criação de evento com fotos permite repetir o envio enquanto a tela continua aberta; ainda falta recuperar esse envio após fechar o aplicativo.

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
    npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
