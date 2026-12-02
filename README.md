# NRV Muros L

Aplicação de cálculo de muros de suporte em L (consola) de betão armado, desenvolvida para a **NRV Consultores de Engenharia**.

A aplicação é um único ficheiro HTML que funciona no navegador, sem instalação e sem internet. Faz as verificações geotécnicas e estruturais segundo os Eurocódigos, com o Anexo Nacional português, e exporta o relatório de cálculo em PDF, Word e HTML.

## Funcionalidades

- **Verificações estáticas (EC7, Abordagem de Cálculo 1, combinações 1 e 2):**
  - deslizamento drenado e não drenado;
  - capacidade de carga (Anexo D);
  - derrubamento (EQU);
  - excentricidade e tensões no solo.
- **Verificações sísmicas (EC8-1 e EC8-5):**
  - ação sísmica por concelho (zonas tipo 1 e tipo 2);
  - impulsos de Mononobe-Okabe com +kv e −kv;
  - deslizamento coesivo e atrítico, com passivo e dente como opções;
  - capacidade de carga pelo Anexo F e pelo EC7 Anexo D, indicando qual governa;
  - derrubamento.
- **Betão armado (EC2):**
  - esforços no paramento e na sapata;
  - armaduras AS1 a AS4 e dispensa de armadura;
  - esforço transverso;
  - controlo da fendilhação;
  - amarração e espaçamentos.
- **Interface:**
  - desenho da secção à escala;
  - gráficos de fatores de segurança, tensões no solo e esforços no paramento;
  - ajuda de preenchimento com figuras.
- **Relatório de cálculo** em PDF, Word (.docx) e HTML:
  - capa e cabeçalho NRV;
  - escolha das partes e das verificações a incluir.
- **Guardar e abrir cálculos** em ficheiro JSON.

## Como usar

1. Abra `dist/NRV_Muros_L.html` num navegador atual (Chrome, Edge, Firefox ou Safari).
2. Preencha os dados da obra, a geometria, os solos, as ações, a ação sísmica e as armaduras.
3. Os resultados atualizam-se automaticamente. O quadro **Verificações** indica o que cumpre (OK) e o que não cumpre (KO).
4. Para exportar o relatório, use os botões **PDF**, **Word** ou **HTML**.
5. Para guardar o cálculo, use **Guardar JSON**. Para o retomar mais tarde, use **Abrir JSON**.

## Estrutura do repositório

```
src/
  app.html              interface (modelo com marcadores {{...}})
  calc.js               motor de cálculo (EC7, EC8, EC2)
  report.js             relatório de cálculo (PDF, DOCX, HTML)
  data/municipios.json  zonas sísmicas por concelho (Anexo Nacional)
  help/imgs.json        figuras da ajuda de preenchimento
assets/
  nrv_mark*.png, nrv_glyph*.png, NRV_Conversor.ico   logótipo NRV
  fonts/                Liberation Sans (fonte embutida no PDF)
tools/build.py          gera o ficheiro HTML único
test/validacao.test.js  teste de validação (60 valores de controlo)
dist/NRV_Muros_L.html   aplicação pronta a usar
docs/index.html         cópia para o GitHub Pages
```

## Build

Requisitos: Python 3 e Node.js 18 ou superior.

```bash
npm install        # instala o jsPDF e o jsPDF-AutoTable, que ficam embutidos no HTML
npm run build      # gera dist/NRV_Muros_L.html e docs/index.html
npm test           # corre a validação do motor de cálculo
```

O teste compara 60 resultados de um caso de referência: forças, fatores de segurança, critério do Anexo F, esforços e armaduras. O resultado esperado é `60 checks, 0 diffs`.

Sem `npm install`, o build gera na mesma o ficheiro, mas a exportação para PDF passa a carregar o jsPDF da internet.

## Normas

| Norma | Título |
|---|---|
| NP EN 1990:2009 | Eurocódigo 0: Bases para o projeto de estruturas |
| NP EN 1991-1-1:2009 | Eurocódigo 1: Ações em estruturas. Parte 1-1: Ações gerais |
| NP EN 1992-1-1:2010 | Eurocódigo 2: Projeto de estruturas de betão. Parte 1-1 |
| NP EN 1997-1:2010 | Eurocódigo 7: Projeto geotécnico. Parte 1: Regras gerais |
| NP EN 1998-1:2010 | Eurocódigo 8: Projeto de estruturas para resistência aos sismos. Parte 1 (com Anexo Nacional) |
| NP EN 1998-5:2010 | Eurocódigo 8: Parte 5: Fundações, estruturas de suporte e aspetos geotécnicos |

Os pressupostos de cálculo estão descritos em detalhe no separador **Pressupostos** da aplicação e no relatório.

## Aviso

Esta aplicação é uma ferramenta de apoio ao projeto. Os resultados devem ser verificados por um engenheiro qualificado, que é o responsável pelo projeto.

## Licença

Software privado, com todos os direitos reservados. Ver [LICENSE](LICENSE).

## Componentes de terceiros

- [jsPDF](https://github.com/parallax/jsPDF) 2.5.1 e [jsPDF-AutoTable](https://github.com/simonbengtsson/jsPDF-AutoTable) 3.8.2 (licença MIT)
- Liberation Sans (SIL Open Font License 1.1)

---

Copyright © NRV 2026 - 2027 · Dias DevSoft
