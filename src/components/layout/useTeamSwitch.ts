import { useNavigate } from 'react-router-dom';
import { useOrganization } from '../../shared/hooks/organization.hooks';
import { BEFORE_WORKSPACE_CHANGE } from '../../shared/hooks/useResearchUnsavedChanges';

/** Switches the workspace, unless the page holds unsaved work the person decides to keep */
export const useTeamSwitch = () => {
  const { activeOrganization, setActiveOrganizationId } = useOrganization();
  const navigate = useNavigate();
  return (id: string) => {
    if (id === activeOrganization?.id) return;
    if (!window.dispatchEvent(new Event(BEFORE_WORKSPACE_CHANGE, { cancelable: true }))) return;
    setActiveOrganizationId(id);
    // A page of the previous workspace (a survey, a project) does not exist in the next one
    navigate('/surveys');
  };
};
