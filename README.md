# Lista de presentes da casa nova

Site estático (GitHub Pages) com dados no Firebase. Qualquer pessoa abre o link e reserva um presente, sem criar conta. Só o dono, logado com Google, gerencia a lista.

## Configuração (uma vez só)

### 1. Projeto no Firebase

1. Acesse https://console.firebase.google.com e crie um projeto (o Google Analytics pode ficar desligado).
2. Na página inicial do projeto, clique no ícone **Web** (`</>`) para registrar um app. Não precisa marcar Firebase Hosting.
3. Copie o objeto `firebaseConfig` que aparece e cole no arquivo [`minha-casa/firebase-config.js`](minha-casa/firebase-config.js), no lugar dos valores de exemplo.
4. No mesmo arquivo, troque `ownerEmail` pelo e-mail da sua conta Google.

Os valores do `firebaseConfig` não são segredo: eles só identificam o projeto. Quem garante que só você edita a lista são as regras do passo 3.

### 2. Login

Em **Build → Authentication → Sign-in method**, ative:

- **Google**
- **Anônimo** (é o que deixa os convidados reservarem sem criar conta)

Em **Authentication → Settings → Authorized domains**, adicione `lucasotaviani.github.io`.

### 3. Banco de dados

1. Em **Build → Firestore Database**, clique em **Criar banco de dados**, escolha o modo de produção e a região `southamerica-east1 (São Paulo)`.
2. Na aba **Regras**, apague o conteúdo e cole o arquivo [`firestore.rules`](firestore.rules).
3. Troque `seu-email@gmail.com` pelo mesmo e-mail do `ownerEmail` e clique em **Publicar**.

### 4. GitHub Pages

Em **Settings → Pages** do repositório:

- **Source:** Deploy from a branch
- **Branch:** `main`, pasta `/ (root)`

O site fica em https://lucasotaviani.github.io/minha-casa/ (a publicação pode levar alguns minutos).

### 5. Primeiro acesso

Abra https://lucasotaviani.github.io/minha-casa/login/ e entre com a conta Google do `ownerEmail`. Você volta para a lista com os botões de adicionar item, aparência e sair no topo.

A página de login não tem link no site, mas o endereço não é segredo (este repositório é público). Quem protege a lista são as regras do Firestore: qualquer outra conta é recusada.

## Como funciona

- **Convidados** entram de forma anônima e automática. Cada um só consegue gravar a própria reserva. Se a pessoa trocar de aparelho ou limpar o navegador, ela não consegue mais desfazer a reserva sozinha; o dono libera pelo painel.
- **Imagens** podem ser um endereço `https://` (botão direito na foto da loja → "Copiar endereço da imagem") ou um arquivo enviado. Arquivos são reduzidos no navegador e guardados no Firestore, então não é preciso ativar o Firebase Storage (que exige plano pago).
- Tudo cabe no plano gratuito (Spark) do Firebase.
- Os nomes que os convidados deixam ao reservar ficam legíveis para quem consultar o banco diretamente. Não é uma lista privada.

## Arquivos

| Arquivo | Conteúdo |
| --- | --- |
| `minha-casa/index.html` | Estrutura e estilos da página |
| `minha-casa/login/index.html` | Login do dono (sem link no site) |
| `minha-casa/app.js` | Lógica da lista, login e acesso ao Firestore |
| `minha-casa/firebase-config.js` | Configuração do projeto Firebase e e-mail do dono |
| `firestore.rules` | Regras de segurança do banco (colar no console) |
