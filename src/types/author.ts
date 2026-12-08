export interface AuthorPreview {
  id: string;
  first_name: string;
  last_name: string;
  middle_name: string | null;
  email: string;
  /** The colour of the letter avatar; an older server does not report it */
  avatar_color?: string | null;
}
