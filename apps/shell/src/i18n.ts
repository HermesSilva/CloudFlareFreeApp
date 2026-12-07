// Textos do shell. Novo idioma = novo dicionário com as mesmas chaves.
const ptBR = {
  "common.loading": "Carregando…",
  "common.retry": "Tentar novamente",
  "login.subtitle": "Entre para continuar",
  "login.google": "Continuar com o Google",
  "login.apple": "Continuar com a Apple",
  "login.legal": "Ao continuar, você concorda com os Termos de Uso e a Política de Privacidade.",
  "login.failed": "Não foi possível entrar. Tente novamente.",
  "login.noProvider": "Nenhum método de login está configurado para esta plataforma.",
  "home.greeting": "Olá, {name}!",
  "home.greetingNoName": "Olá!",
  "home.intro": "Você está conectado. As telas do app aparecerão aqui.",
  "home.signOut": "Sair",
  "error.offline": "Sem conexão. Verifique a internet e tente novamente.",
  "error.limit": "O serviço atingiu o limite diário. Tente novamente mais tarde.",
  "error.sessionExpired": "Sua sessão expirou. Entre novamente.",
  "error.generic": "Algo deu errado. Tente novamente.",
} as const;

export type TextKey = keyof typeof ptBR;

export function t(key: TextKey, vars: Record<string, string> = {}): string {
  return ptBR[key].replace(/\{(\w+)\}/g, (_, name: string) => vars[name] ?? "");
}
