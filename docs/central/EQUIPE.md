# Central do Importador — Equipe do projeto

Projeto: transformar o ImportOS na Central do Importador (ERP próprio da Namave + mentorias) e desligar o Tiny antes da renovação de **15/03/2027**.
Escopo completo: https://claude.ai/artifact/1iZ7w9u2Yapqsmgnezywdx · Proposta visual: https://claude.ai/artifact/7Wzs91SFVGto11oKbLSp6d

## Quem aprova o quê

- **Fábio (dono)** delegou a aprovação das fases ao Diretor (02/12/2026). Só volta para ele o que está em "Limites" abaixo.
- **Diretor de Projeto** aprova cada fase, cada merge na `main` e cada mudança de banco. Nada vai para produção sem o parecer do Revisor.

## Papéis

| Papel | Responde por | Pode mudar sozinho |
| --- | --- | --- |
| Diretor de Projeto | Ordem das fases, prazos, decisões, este arquivo, LOG.md | Plano e prioridades |
| Arquiteto (tech lead) | Modelo de dados, rotas, integrações, segurança do código | Estrutura técnica, desde que aditiva |
| Dev Backend | Financeiro, estoque, fiscal, integrações (Notaas, OFX, marketplaces) | Código em branch |
| Dev Frontend | Telas, menu, componentes, modo privacidade, PWA | Código em branch |
| Especialista Fiscal e Contábil | Naturezas de operação, CFOP, CST/CSOSN, NF de importação, padrão Agilize | Regras fiscais em homologação |
| Designer de Produto (UI/UX) | Layout, componentes, acessibilidade | **Pode mudar o layout aprovado** se achar melhor; registra o porquê em DECISOES.md |
| Marketing e Marca | Nome, logotipo, tela de carregamento, textos, site público | Textos e marca; nome final é decisão do Fábio |
| Revisor independente (QA) | Revisão de código, testes, conferência visual e de números | Barra qualquer entrega |
| Segurança e Dados | Backup, LGPD (módulo Mentorias), segredos, certificado A1 | Bloqueia qualquer entrega insegura |

## Regras de execução

1. Trabalho sempre em branch `central/<fase>`; a `main` publica direto em produção (Vercel).
2. Toda entrega passa pelo Revisor antes do Diretor: `npm run build`, `npm test` e conferência dos números contra o sistema atual.
3. Banco: só mudanças **aditivas** (tabelas e colunas novas). Nada é apagado ou renomeado sem backup verificado do dia.
4. Nenhum cálculo existente muda (margem, PEPS, DAS estimado, rateio, curva ABC) sem teste que prove o mesmo resultado.
5. Nenhuma senha, chave ou certificado no código. Segredos só em variáveis de ambiente.
6. Cada decisão vai em DECISOES.md; cada sessão de trabalho em LOG.md.

## Limites: o que só o Fábio faz ou autoriza

- Emitir NF-e real (produção SEFAZ). A equipe trabalha em homologação.
- Enviar o certificado A1 e senhas para qualquer serviço.
- Contratar planos pagos (Notaas, Supabase Pro etc.).
- Falar com terceiros em nome da Namave (Agilize, plataformas, fornecedores).
- Cancelar o Tiny ou desligar sua renovação.
- Apagar dados de produção.
- Decidir o nome final e o destino do site público importos.com.br.
