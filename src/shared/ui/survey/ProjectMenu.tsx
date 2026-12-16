import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { Menu, DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { AppButton } from '../AppButton';

interface ProjectMenuProps {
  name: string;
  onEdit: () => void;
  onDelete: () => void;
}

export const ProjectMenu = ({ name, onEdit, onDelete }: ProjectMenuProps) => (
  // The dialog opened by a menu item takes over focus while the menu is closing.
  <Menu modal={false} trigger={
    <AppButton type="text" className="project-env__menu" icon={<MoreHorizontal />} aria-label={`Действия с проектом «${name}»`} />
  }>
    <DropdownMenuItem icon={Pencil} onSelect={onEdit}>Изменить</DropdownMenuItem>
    <DropdownMenuSeparator />
    <DropdownMenuItem variant="destructive" icon={Trash2} onSelect={onDelete}>Удалить</DropdownMenuItem>
  </Menu>
);
