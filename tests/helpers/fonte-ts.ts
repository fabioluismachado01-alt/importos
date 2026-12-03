// Leitura de código-fonte TypeScript pela AST (compilador do próprio projeto), para os
// testes estáticos de segurança. Mais confiável que regex: o corpo da função termina
// onde a função termina, e pega export default / export { } / export const = async.
import ts from 'typescript'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

export function arquivosTs(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    if (statSync(p).isDirectory()) return arquivosTs(p)
    return /\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : []
  })
}

export function parse(caminho: string): ts.SourceFile {
  return ts.createSourceFile(caminho, readFileSync(caminho, 'utf8'), ts.ScriptTarget.Latest, true)
}

export function temUseServer(sf: ts.SourceFile): boolean {
  const primeiro = sf.statements[0]
  return !!primeiro && ts.isExpressionStatement(primeiro) && ts.isStringLiteral(primeiro.expression) && primeiro.expression.text === 'use server'
}

type FuncaoExportada = { nome: string; corpo: string; params: string }

function textoFuncao(no: ts.Node, sf: ts.SourceFile): FuncaoExportada | null {
  if (ts.isFunctionDeclaration(no) || ts.isArrowFunction(no) || ts.isFunctionExpression(no)) {
    return { nome: '', corpo: no.getText(sf), params: no.parameters.map((p) => p.getText(sf)).join(', ') }
  }
  return null
}

// Funções exportadas (o que vira server action num arquivo 'use server').
export function funcoesExportadas(sf: ts.SourceFile): FuncaoExportada[] {
  const locais = new Map<string, ts.Node>()
  for (const st of sf.statements) {
    if (ts.isFunctionDeclaration(st) && st.name) locais.set(st.name.text, st)
    if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name) && d.initializer) locais.set(d.name.text, d.initializer)
  }
  const out: FuncaoExportada[] = []
  const exportado = (n: ts.Node) => !!(ts.getCombinedModifierFlags(n as ts.Declaration) & ts.ModifierFlags.Export)
  for (const st of sf.statements) {
    if (ts.isFunctionDeclaration(st) && exportado(st)) {
      const f = textoFuncao(st, sf)!
      const padrao = !!(ts.getCombinedModifierFlags(st) & ts.ModifierFlags.Default)
      out.push({ ...f, nome: st.name?.text ?? (padrao ? 'default' : '?') })
    } else if (ts.isVariableStatement(st) && exportado(st)) {
      for (const d of st.declarationList.declarations) {
        const f = d.initializer && textoFuncao(d.initializer, sf)
        out.push(f ? { ...f, nome: d.name.getText(sf) } : { nome: d.name.getText(sf), corpo: d.getText(sf), params: '' })
      }
    } else if (ts.isExportAssignment(st)) {
      const alvo = ts.isIdentifier(st.expression) ? locais.get(st.expression.text) : st.expression
      const f = alvo && textoFuncao(alvo, sf)
      out.push(f ? { ...f, nome: 'default' } : { nome: 'default', corpo: st.getText(sf), params: '' })
    } else if (ts.isExportDeclaration(st) && st.exportClause && ts.isNamedExports(st.exportClause) && !st.isTypeOnly) {
      for (const el of st.exportClause.elements) {
        if (el.isTypeOnly) continue
        const local = (el.propertyName ?? el.name).text
        const alvo = st.moduleSpecifier ? null : locais.get(local)
        const f = alvo && textoFuncao(alvo, sf)
        out.push(f ? { ...f, nome: el.name.text } : { nome: el.name.text, corpo: st.getText(sf), params: '' })
      }
    }
  }
  return out
}

export type EscritaPrisma = {
  arquivo: string
  funcao: string
  modelo: string
  operacao: string
  where: string
  linha: number
}

const OPERACOES = new Set(['update', 'delete', 'upsert', 'updateMany', 'deleteMany'])

function nomeFuncaoEnvolvente(no: ts.Node, sf: ts.SourceFile): string {
  let n: ts.Node | undefined = no.parent
  while (n) {
    if (ts.isFunctionDeclaration(n) && n.name) return n.name.text
    if ((ts.isArrowFunction(n) || ts.isFunctionExpression(n)) && ts.isVariableDeclaration(n.parent)) return n.parent.name.getText(sf)
    if (ts.isMethodDeclaration(n)) return n.name.getText(sf)
    n = n.parent
  }
  return '(topo)'
}

// Toda chamada <x>.<modelo>.<update|delete|upsert|updateMany|deleteMany>(...) com o texto do where
// (x pode ser prisma, tx, db, this.prisma...). Chamadas sem where literal não interessam ao teste.
export function escritasPrisma(caminho: string, raiz: string): EscritaPrisma[] {
  const sf = parse(caminho)
  const out: EscritaPrisma[] = []
  const visitar = (no: ts.Node) => {
    if (ts.isCallExpression(no) && ts.isPropertyAccessExpression(no.expression) && OPERACOES.has(no.expression.name.text)) {
      const alvo = no.expression.expression
      // qualquer <x>.<modelo>.<op>(...): prisma, tx, db, this.prisma, um cliente renomeado etc.
      if (ts.isPropertyAccessExpression(alvo)) {
        const arg = no.arguments[0]
        let where = '(sem where literal)'
        if (arg && ts.isObjectLiteralExpression(arg)) {
          const w = arg.properties.find((p) => p.name && p.name.getText(sf) === 'where')
          if (w) where = w.getText(sf)
        }
        out.push({
          arquivo: relative(raiz, caminho),
          funcao: nomeFuncaoEnvolvente(no, sf),
          modelo: alvo.name.text,
          operacao: no.expression.name.text,
          where: where.replace(/\s+/g, ' '),
          linha: sf.getLineAndCharacterOfPosition(no.getStart(sf)).line + 1,
        })
      }
    }
    ts.forEachChild(no, visitar)
  }
  visitar(sf)
  return out
}
