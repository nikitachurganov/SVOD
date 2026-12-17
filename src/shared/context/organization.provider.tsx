import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from '../hooks/auth.hooks';
import { diagnosticTeam, isSupportView } from '../lib/diagnosticAccess';
import {
  getMyOrganizations,
  getDefaultOrganization,
  createOrganization as createOrganizationApi,
  type CreateOrganizationPayload,
} from '../api/organizations.api';
import type { OrganizationResponse } from '../../types/organization';
import { OrganizationContext, type OrganizationContextValue } from './organization.context';

const ACTIVE_ORG_KEY = 'active_organization_id';
const teamStorage = isSupportView ? diagnosticTeam : localStorage;

/**
 * The standalone surveys service makes sure the person has a team (the server creates «Моя команда»
 * on the first call); the list says which plan each team works on, the answer about one team does not.
 */
const fetchOrganizations = async (): Promise<OrganizationResponse[]> => {
  if (isSupportView) return getMyOrganizations();
  const first = await getDefaultOrganization();
  const all = await getMyOrganizations().catch(() => [first]);
  const firstInList = all.find((org) => org.id === first.id);
  return [firstInList ?? first, ...all.filter((org) => org.id !== first.id)];
};

export const OrganizationProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();

  const [organizations, setOrganizations] = useState<OrganizationResponse[]>([]);
  const [activeOrgId, setActiveOrgId] = useState<string | null>(
    () => teamStorage.getItem(ACTIVE_ORG_KEY),
  );
  const [refreshing, setRefreshing] = useState(false);
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
  const isLoading = refreshing || (!!user && loadedUserId !== user.id);

  const loadOrganizations = useCallback(async () => {
    if (!user) {
      setOrganizations([]);
      return;
    }
    setRefreshing(true);
    try {
      const orgs = await fetchOrganizations();
      setOrganizations(orgs);

      if (orgs.length > 0) {
        const savedId = teamStorage.getItem(ACTIVE_ORG_KEY);
        const savedExists = orgs.some((o) => o.id === savedId);
        if (!savedExists) {
          const firstId = orgs[0].id;
          setActiveOrgId(firstId);
          teamStorage.setItem(ACTIVE_ORG_KEY, firstId);
        }
      } else {
        setActiveOrgId(null);
        teamStorage.removeItem(ACTIVE_ORG_KEY);
      }
    } catch {
      setOrganizations([]);
    } finally {
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    let cancelled = false;

    if (!user) {
      queueMicrotask(() => {
        if (!cancelled) {
          setOrganizations([]);
          setLoadedUserId(null);
        }
      });
      return () => {
        cancelled = true;
      };
    }

    fetchOrganizations()
      .then((orgs) => {
        if (cancelled) return;
        setOrganizations(orgs);
        if (orgs.length > 0) {
          const savedId = teamStorage.getItem(ACTIVE_ORG_KEY);
          const savedExists = orgs.some((o) => o.id === savedId);
          if (!savedExists) {
            const firstId = orgs[0].id;
            setActiveOrgId(firstId);
            teamStorage.setItem(ACTIVE_ORG_KEY, firstId);
          }
        } else {
          setActiveOrgId(null);
          teamStorage.removeItem(ACTIVE_ORG_KEY);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setOrganizations([]);
      })
      .finally(() => {
        if (!cancelled) setLoadedUserId(user.id);
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  const setActiveOrganizationId = useCallback((id: string) => {
    setActiveOrgId(id);
    teamStorage.setItem(ACTIVE_ORG_KEY, id);
  }, []);

  const createOrganization = useCallback(
    async (payload: CreateOrganizationPayload) => {
      const org = await createOrganizationApi(payload);
      setOrganizations((prev) => [org, ...prev]);
      setActiveOrgId(org.id);
      teamStorage.setItem(ACTIVE_ORG_KEY, org.id);
      return org;
    },
    [],
  );

  const activeOrganization = useMemo(
    () => organizations.find((o) => o.id === activeOrgId) ?? null,
    [organizations, activeOrgId],
  );

  // An answer without a role (an old server) is not a reason to take the buttons away
  const canEdit = activeOrganization !== null && activeOrganization.my_role !== 'reader';

  const value = useMemo<OrganizationContextValue>(
    () => ({
      organizations,
      activeOrganization,
      isLoading,
      canEdit,
      setActiveOrganizationId,
      refreshOrganizations: loadOrganizations,
      createOrganization,
    }),
    [
      organizations,
      activeOrganization,
      isLoading,
      canEdit,
      setActiveOrganizationId,
      loadOrganizations,
      createOrganization,
    ],
  );

  return (
    <OrganizationContext.Provider value={value}>
      {children}
    </OrganizationContext.Provider>
  );
};
