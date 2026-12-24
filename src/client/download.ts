/** Propose un fichier texte créé dans le navigateur (rien n'est envoyé au serveur). */
export function downloadText(filename: string, content: string, type = 'text/plain'): void {
  const url = URL.createObjectURL(new Blob([content], { type: `${type};charset=utf-8` }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  // Laisse au navigateur le temps de lire le contenu avant de le libérer.
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
