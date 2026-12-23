# Trabalho_Faculdade_DashBoard_interavivo
# 📊 Dashboard com APIs

Painel web feito com **HTML, CSS e JavaScript puros** (sem frameworks e sem bibliotecas) que consulta APIs públicas e gratuitas e mostra clima, previsão, CEP, câmbio, taxas econômicas e feriados em cards. Tem tema claro/escuro com transição suave, gráficos desenhados à mão em SVG e animações leves.

> Projeto de estudo da disciplina de desenvolvimento web (Aula 4 — Dashboard com APIs).

<!-- Dica: adicione aqui uma captura de tela do projeto, por exemplo:
![Dashboard no tema claro](docs/tema-claro.png)
![Dashboard no tema escuro](docs/tema-escuro.png)
-->

## ✨ Funcionalidades

| Card | O que mostra | API |
|------|--------------|-----|
| 🌤️ **Clima Atual** | Temperatura, vento, umidade e gráfico de temperatura × umidade das próximas 24 h | Open-Meteo |
| 📅 **Previsão de 7 dias** | Máxima, mínima e chance de chuva, com gráfico (linhas + barras) | Open-Meteo |
| 📍 **Consulta de CEP** | Rua, bairro, cidade e UF do CEP digitado (também funciona com Enter) | BrasilAPI |
| 💱 **Câmbio e Bitcoin** | Dólar, euro e bitcoin em reais, com a variação do dia | AwesomeAPI |
| 🏦 **Taxas** | Selic, CDI e IPCA | BrasilAPI |
| 🎉 **Próximo Feriado** | Nome, data e quantos dias faltam (passa para o ano seguinte quando necessário) | BrasilAPI |

Além dos cards:

- 🌙 **Modo escuro** com transição suave, lembrado entre visitas (`localStorage`) e aplicado antes da página aparecer, sem "piscar".
- 🔄 Botão **Atualizar Dados** que recarrega todos os cards, exceto o CEP, que só consulta quando o usuário busca.
- 📱 **Layout responsivo** com CSS Grid.
- ♿ Respeita a preferência do sistema por **menos movimento** (`prefers-reduced-motion`).

## 🌐 APIs utilizadas

Todas são gratuitas e **não exigem chave de API**.

| Serviço | Endpoint usado | Documentação |
|---------|----------------|--------------|
| Open-Meteo | `https://api.open-meteo.com/v1/forecast` | https://open-meteo.com/en/docs |
| BrasilAPI | `/api/cep/v1/{cep}`, `/api/feriados/v1/{ano}` e `/api/taxas/v1` em `https://brasilapi.com.br` | https://brasilapi.com.br/docs |
| AwesomeAPI | `https://economia.awesomeapi.com.br/json/last/USD-BRL,EUR-BRL,BTC-BRL` | https://docs.awesomeapi.com.br |

## 🗂️ Estrutura do projeto

```
.
├── index.html   # Estrutura da página: cabeçalho e os 6 cards
├── style.css    # Paleta de cores, tema escuro, layout, animações e gráficos
└── script.js    # Requisições às APIs, gráficos SVG, tema e eventos
```

## 🚀 Como executar

Não há nada para instalar.

1. Baixe ou clone o repositório:
   ```bash
   git clone https://github.com/SEU-USUARIO/SEU-REPOSITORIO.git
   cd SEU-REPOSITORIO
   ```
2. Abra o arquivo `index.html` no navegador (duplo clique) e mantenha a conexão com a internet ligada.

Se preferir um servidor local (por exemplo, com a extensão **Live Server** do VS Code, ou com Python):

```bash
python3 -m http.server 8000
# depois acesse http://localhost:8000
```

## 🧠 Como funciona

### Fluxo ao abrir a página

1. Um pequeno script no `<head>` lê o tema salvo e adiciona a classe `dark-mode` na tag `<html>` antes da primeira renderização.
2. O `style.css` é aplicado e a página já aparece no tema correto.
3. O `script.js` seleciona os elementos, liga os eventos e chama `atualizarTudo()`.
4. Cada função `carregar...()` busca sua API **em paralelo** e atualiza o próprio card quando a resposta chega.
5. Uma falha em uma API mostra uma mensagem de erro apenas naquele card; os outros continuam funcionando.

### Principais funções do `script.js`

| Função | Responsabilidade |
|--------|------------------|
| `buscarJson(url, mensagemErro)` | Faz o `fetch`, valida o status HTTP e devolve o JSON |
| `escapar(texto)` | Converte dados externos em texto seguro antes do `innerHTML` (evita XSS) |
| `alternarTema()` | Liga/desliga o modo escuro e grava a escolha no `localStorage` |
| `carregarClima()` / `criarGrafico()` | Clima atual e gráfico das próximas 24 h |
| `carregarPrevisao()` / `criarGraficoPrevisao()` | Previsão de 7 dias e seu gráfico |
| `buscarCep()` | Valida 8 dígitos com regex e consulta a BrasilAPI |
| `carregarCambio()` | Cotações com variação (verde sobe, vermelho cai) |
| `carregarTaxas()` | Selic, CDI e IPCA |
| `carregarFeriado()` | Próximo feriado e dias restantes |
| `atualizarTudo()` | Dispara todas as atualizações |

### Gráficos sem biblioteca

Os dois gráficos são montados como texto SVG pelas funções `criarGrafico` e `criarGraficoPrevisao`. Cada valor é convertido em posição na tela por uma regra de três (lembrando que no SVG o eixo `y` cresce para baixo). As cores vêm de classes CSS que usam variáveis, então os gráficos também trocam de cor com o tema.

### Tema claro/escuro

As cores ficam em variáveis CSS (`--bg-color`, `--card-bg`, `--primary`...) definidas em `:root` e redefinidas em `:root.dark-mode`. Uma regra global de `transition` anima fundo, texto, bordas, sombras, `fill` e `stroke` por 0,6 s. A classe `sem-transicao` desliga as transições só durante o carregamento inicial.

## 🔧 Personalização

**Mudar a cidade do clima e da previsão:** edite as coordenadas no topo do `script.js`.

```js
const LAT = -16.6869;   // Goiânia-GO
const LON = -49.2648;
```

Lembre de atualizar também os títulos dos cards no `index.html` (os textos "Goiânia").

**Mudar as cores:** altere as variáveis em `:root` e `:root.dark-mode` no `style.css`.

**Adicionar um novo card:**

1. No `index.html`, crie uma `<section class="card">` com um `<div id="meu-card" class="card-body">`.
2. No `script.js`, selecione o elemento e crie uma função `async` com `try/catch` usando `buscarJson` e `escapar`.
3. Chame a função dentro de `atualizarTudo()`.

O estilo, a animação de entrada e o tema escuro são herdados automaticamente pelo CSS.

## 🔒 Boas práticas aplicadas

- Todo dado vindo de API passa por `escapar()` antes de entrar no `innerHTML`.
- Validação do CEP com `/^\d{8}$/` (o `isNaN` aceitaria entradas como `1e234567`).
- Datas locais (não UTC) para evitar erro de um dia à noite no horário de Brasília.
- Acesso ao `localStorage` protegido por `try/catch`.
- Código repetido de requisição concentrado em uma única função (`buscarJson`).

## 📝 Limitações conhecidas

- Depende da disponibilidade das APIs públicas; se uma estiver fora do ar, apenas o card correspondente mostra erro.
- Os limites de uso das APIs gratuitas podem mudar; consulte a documentação de cada serviço.
- O dashboard não guarda histórico: todos os dados são buscados de novo a cada atualização.

## 🛠️ Tecnologias

![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)

## 📄 Licença

Defina a licença do seu repositório (por exemplo, [MIT](https://choosealicense.com/licenses/mit/)) e adicione o arquivo `LICENSE`.
