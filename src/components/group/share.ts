export async function shareGroup(token: string, name: string, toast: (text: string) => void) {
  const url = `${window.location.origin}/g/${token}`;
  const data = { title: name, text: `Add your expenses for “${name}” here:`, url };
  if (navigator.share && (!navigator.canShare || navigator.canShare(data))) {
    try {
      await navigator.share(data);
      return;
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast("Link copied. Paste it in the group chat.");
  } catch {
    window.prompt("Copy this link:", url);
  }
}
