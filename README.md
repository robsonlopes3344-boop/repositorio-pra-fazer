# Collins license service

Serviço e painel de administração de licenças. Configure os segredos apenas no ambiente do servidor.

## Painel preparado localmente

O painel reúne criação individual e em lote, cópia de keys geradas e recuperáveis, substituição de key antiga, rotação, banimento e desbanimento, adição de dias, identificação, escolha e remoção de vencimento, liberação e definição de hash de HWID, cópia do hash, limpeza de especificações, consulta de pedidos de reset, aprovação ou recusa dos pedidos, busca, exportação CSV sem o texto das keys, seleção por linha ou de todas as visíveis e limpeza da seleção. As ações em lote oferecem adição de dias, banimento, desbanimento, liberação de HWID, identificação, definição ou remoção de vencimento e limpeza de especificações. Elas são processadas individualmente, com confirmação e indicação de falhas; o cliente aguarda o limite de requisições quando necessário.

Free Fire, FiveM e Roblox aparecem em listas separadas e cada produto possui exclusão em massa própria. O botão global exclui keys de todos os produtos e também contas e solicitações de HWID vinculadas. As exclusões são permanentes; exigem autenticação administrativa e confirmação digitada, e a exclusão global exige uma segunda confirmação. A exclusão global ocorre em uma transação no banco.

Também há filtros por licença expirada, banida, conta vinculada ou não, HWID vinculado ou liberado, vencimento em sete ou 30 dias, sem vencimento, key recuperável ou antiga, existência de login e produto. A lista pode ser ordenada por ID, vencimento, identificação, usuário ou último login. Os totais se referem à lista carregada inteira, não apenas ao filtro. A exportação protege células de fórmulas e não inclui keys nem hashes de HWID.

O vínculo por HWID associa o hash fornecido pelo cliente às contas FiveM e Free Fire. A lógica não autentica independentemente o hardware. O produto Free Fire usa keys separadas; clientes antigos que não informam produto continuam usando FiveM. O registro tem nome único entre produtos. O cliente Free Fire deve ser atualizado junto com o serviço. Não presumir que keys Roblox tenham proteção por HWID: este repositório não demonstra o cliente que as valida.

### Preparação e testes

```bat
npm ci
node --check server.mjs
node --check admin.js
node --check admin-tools.js
node tests/admin-api.test.mjs
npx --yes deno check --node-modules-dir=auto supabase/functions/collins-key-backend/index.ts
```

O teste da API usa um backend simulado, sem acesso a dados reais. Não comprova o comportamento das operações SQL na função implantada nem o funcionamento de uma aplicação cliente real.

A função versionada parte da versão 11 observada no Supabase, preservando as operações existentes e acrescentando o produto Free Fire, leitura e definição do hash, vencimento e limpeza de especificações. A migração `freefire_product` amplia o conjunto aceito na restrição de produto sem remover licenças. A cópia em `production-v11.ts` registra a base anterior e não é o ponto de entrada de deploy. As alterações do banco devem anteceder a função, e a função deve anteceder o deploy do servidor.


