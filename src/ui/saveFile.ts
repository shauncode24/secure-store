import { isIOS } from '../state/platform.ts';

/**
 * Hands a file to the user: the share sheet on iOS, a download elsewhere. False if they
 * cancelled. Call it straight from a tap.
 */
export async function saveFile(name: string, text: string): Promise<boolean> {
  const file = new File([text], name, { type: 'application/octet-stream' });
  if (isIOS && (navigator as Partial<Navigator>).canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return false;
      // The share sheet refused, so fall back to a download.
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 60_000);
  return true;
}
