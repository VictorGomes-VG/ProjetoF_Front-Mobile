# Welcome to your Expo app 👋

## Beta Android e notificações

Os perfis `development`, `preview` e `production` estão em `eas.json`. Para `preview` e `production`, configure `EXPO_PUBLIC_API_URL` (HTTPS e domínio público), `APP_ANDROID_PACKAGE` e `GOOGLE_MAPS_ANDROID_API_KEY` no perfil ou no ambiente EAS correspondente. O identificador do projeto vem de `app.json` e pode ser substituído por `EXPO_PROJECT_ID`. A configuração falha antes da build se esses valores faltarem ou se a API apontar para HTTP/localhost/IP. Escolha um identificador Android disponível e mantenha a mesma assinatura para atualizações. Restrinja a chave Maps pelo pacote e pelo SHA-1 da assinatura. `EXPO_PUBLIC_API_URL` e a chave Maps embutida no aplicativo não são segredos.

O perfil `preview` já aponta para a API temporária do beta e usa o pacote Android `br.com.friendzone.app`. O endereço contém o IP atual da EC2: atualize-o antes de gerar outra build caso esse IP mude. O projeto EAS está vinculado em `app.json`; ainda é necessário configurar `GOOGLE_MAPS_ANDROID_API_KEY` no ambiente EAS `preview` e verificar o SHA-1 da assinatura usada na build antes de restringir a chave. Verifique a disponibilidade do pacote antes de publicar na Play Store.

Para push Android, configure o projeto Firebase e as credenciais FCM no EAS e disponibilize `GOOGLE_SERVICES_JSON` como arquivo secreto do EAS; confirme que o arquivo está disponível no worker de build. Nunca versione credenciais, arquivos `google-services.json` ou keystores. As contas Expo e Firebase ainda precisam ser criadas/vinculadas.

O workflow `Mobile CI` valida o código em PRs e na branch principal. O workflow manual `Build Android beta` executa novamente essas verificações e usa o segredo `EXPO_TOKEN` do ambiente GitHub `beta` para iniciar a build EAS de distribuição interna; configure primeiro as variáveis do ambiente EAS `preview` e o projeto. O APK é instalado diretamente no Android e não exige Metro.

A busca de localização deixou de enviar autocomplete ao Nominatim público. No Android/iOS ela usa a busca nativa somente quando a pessoa toca na lupa e pode exigir permissão de localização; se falhar ou estiver indisponível no navegador, a pessoa ainda pode marcar o ponto diretamente no mapa. Antes de voltar a oferecer autocomplete, escolha e configure um provedor que o permita e revise seus custos.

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


### Google Maps no navegador, só para teste local

- Para prototipar sem informar faturamento, use uma [Maps Demo Key](https://developers.google.com/maps/documentation/javascript/demo-key), se a conta for elegível. Se usar uma chave regular, habilite **Maps JavaScript API** em um projeto com faturamento configurado. Use uma chave **separada** da chave Android, com restrição de aplicativo **Sites** (`http://localhost:8081/*`) e restrição de API **Maps JavaScript API** para uma chave regular. Use só a origem e porta que você realmente abre, sem curingas amplos.
- No Expo, se quiser sincronizar a configuração, cadastre `EXPO_PUBLIC_GOOGLE_MAPS_WEB_API_KEY` apenas no ambiente `development`. O Expo CLI coloca esse valor no JavaScript do navegador: restrinja a chave no Google Cloud e não use a chave Android. A variável precisa estar disponível localmente ao compilar; use `eas env:pull --environment development` com a sessão autenticada ou defina-a em `.env.local` (não versionado).
- Rode `npm ci` e `npx expo start --web --localhost`. Abra o endereço local autorizado. O Google só é carregado em host de loopback se a variável estiver presente. Uma chave ausente, falha de autenticação ou demora no carregamento mantém o mapa atual (OpenFreeMap, com reserva OpenStreetMap). Nenhuma alteração no mapa Android.

### Reputação pessoal no perfil

O app exibe cinco estrelas a partir de `personalRating: { average: 4.5, count: 8 }` no objeto do usuário retornado pelo backend (login, cadastro e consultas/atualizações de `/api/auth/me`). O campo é opcional; use `null` quando não houver avaliações. A média é de 1 a 5, referente à **pessoa**, e a contagem deve ser um inteiro positivo. O app não usa avaliações de encontros para preencher essa nota. Este ajuste não cria o fluxo de envio de avaliações no backend.
