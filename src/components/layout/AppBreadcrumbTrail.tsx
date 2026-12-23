import { Breadcrumb } from '@/components/ui/display';
import { Link } from 'react-router-dom';
import type { AppBreadcrumbItem } from './appBreadcrumbs';
import './app-breadcrumbs.css';

export const AppBreadcrumbTrail = ({ items }: { items: AppBreadcrumbItem[] | null }) => {
  if (!items?.length) return null;

  return (
    <Breadcrumb
      aria-label="Хлебные крошки"
      className="app-content-header__breadcrumb app-route-breadcrumbs"
      items={items.map((item, index) => {
        const current = index === items.length - 1;
        return {
          key: `${index}:${item.path ?? item.title}`,
          title: current ? (
            <span aria-current="page" title={item.title}>{item.title}</span>
          ) : item.path ? (
            <Link to={item.path} state={item.state} title={item.title}>{item.title}</Link>
          ) : item.title,
        };
      })}
    />
  );
};
