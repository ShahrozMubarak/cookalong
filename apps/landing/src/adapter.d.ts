export interface MountLandingOptions {
  brandName?: string;
  onNavigate?: (href: string) => void;
  isAuthed?: boolean;
  saveData?: boolean;
}

export function mountLanding(
  container: HTMLElement,
  options?: MountLandingOptions,
): () => void;
