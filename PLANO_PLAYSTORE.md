# Plano de Lançamento na Play Store (Beleza Prime SaaS)

Seu objetivo é tornar a aplicação **Beleza Prime SaaS** pronta para publicação na Google Play Store. Nós já estruturamos a arquitetura Master Premium inspirada em CRMs top de linha como o *agendabisness.com*.

Para ir para a Play Store, você vai utilizar o modelo **híbrido/PWA integrado**. A Google Play aceita aplicações web modernas se embaladas corretamente através do TWA (Trusted Web Activity) ou através de bibliotecas como o Capacitor.

Aqui está o roadmap exato que você deve seguir:

## Fase 1: Arquitetura SaaS e Multi-tenant (Parcialmente Concluído)
✅ **Autenticação Padrão Master**: Login com Google via Supabase ou Firebase.
✅ **Escolha de Salão**: A capacidade de um dono de salão gerenciar múltiplos salões.
⏳ **Planos de Assinatura (SaaS)**: Integrar o **Stripe** para cobrar uma mensalidade do dono do salão (ex: R$ 49,90/mês). Se não pagar, o acesso ao painel é bloqueado.

## Fase 2: PWA - Progressive Web App (Concluído Hoje)
✅ **Manifesto PWA**: O arquivo `manifest.json` com nome, cores (dourado/preto) e ícones foi adicionado. 
✅ **Service Worker**: Adicionado o cache local e registro do `sw.js` para carregamento offline básico, essencial para os requisitos da Play Store.
✅ **Interface "App-like"**: Navegação inferior flutuante para mobile, tipografia moderna e gestos, removendo o aspecto de "site".

## Fase 3: Gateway Nativo (Próximo Passo no Local/Vercel)
Como a aplicação está pronta em React (Vite), você não precisa refazê-la do zero para Android.

1. Instale o Capacitor localmente quando baixar seu código:
   `npm install @capacitor/core @capacitor/cli`
2. Inicie e adicione o projeto Android:
   `npx cap init`
   `npm install @capacitor/android`
   `npx cap add android`
3. Troque a URL de compilação da build `dist/` para dentro do pacote web do Capacitor.
4. Rode `npx cap open android` — isso abrirá o Android Studio. 

## Fase 4: Play Store Console Configuration
A Play Store não aceita apps que são "apenas sites espelho" se a experiência de usuário não for boa.
1. **Design**: Você atende a este requisito porque nosso design tem bottom-navigation responsivo e botões otimizados para touch.
2. **Offline Mode**: A Google Play exige tela de erro amigável se ficar sem internet. O Service Worker cobre essa função básica.
3. Crie os "Screenshots" do sistema e uma logo 512x512. Suba o arquivo `.aab` gerado pelo Android Studio para o painel de desenvolvedor do Google (custa US$ 25 taxa única).

---

### Resumo do que foi feito hoje pela Inteligência Artificial:
- **PWA Configurado**: Adicionamos a arquitetura offline e de metadados (`sw.js`).
- **Página de Vendas SaaS (AgendaBisness clone)**: Modificamos a tela principal não mais para atrair *apenas a sua cliente particular*, mas agora atrai **donos de barbearia e designers de unha** para assinarem o seu sistema. Quando eles clicam, criam suas contas isoladas.
- **App Like UI Mobile**: Bottom tab navigator perfeitamente alinhada e dark mode refinado estilo Master.

**Como prosseguir**: Brinque com a interface, convide alguns salões parceiros para testar e, quando o motor de assinaturas (Stripe) for o próximo objetivo, basta me avisar!
