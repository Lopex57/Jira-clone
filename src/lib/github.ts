/** Aceita "dono/nome" ou o endereço do repositório; devolve null se não for um repositório do GitHub. */
export function repoName(text: string) {
  const m = /^(?:https?:\/\/(?:www\.)?github\.com\/)?([\w-]+)\/([\w.-]+?)(?:\.git)?\/?$/i.exec(text.trim());
  return m ? `${m[1]}/${m[2]}` : null;
}

/** Números das tarefas do projeto citadas no texto, sem repetir: "DEV-12 e dev-3" em DEV dá [12, 3]. */
export function citedNumbers(text: string, projectKey: string) {
  const found = text.matchAll(new RegExp(`(?<![A-Za-z0-9-])${projectKey}-(\\d{1,9})(?![A-Za-z0-9])`, "gi"));
  return [...new Set([...found].map((m) => Number(m[1])))];
}
