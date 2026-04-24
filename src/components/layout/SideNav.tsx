import { NavLink } from 'react-router-dom';
import { Home, ImagePlus, Images, Paintbrush, Settings } from 'lucide-react';
import { cn } from '@/lib/utils';

const navItems = [
  { to: '/', label: '首页', icon: Home, exact: true },
  { to: '/image', label: '文生图', icon: ImagePlus },
  { to: '/image/img2img', label: '图生图', icon: Paintbrush },
  { to: '/image/gallery', label: '画廊', icon: Images },
  { to: '/settings', label: '设置', icon: Settings },
];

export function SideNav() {
  return (
    <nav className="flex w-52 shrink-0 flex-col gap-1 border-r bg-sidebar p-3">
      <div className="px-2 py-3">
        <h1 className="text-lg font-bold tracking-tight">AI Playground</h1>
        <p className="text-xs text-muted-foreground">OpenRouter 驱动</p>
      </div>

      <div className="flex flex-col gap-0.5">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.exact}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors',
                isActive
                  ? 'bg-accent text-accent-foreground font-medium'
                  : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground'
              )
            }
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </NavLink>
        ))}
      </div>

      <div className="mt-auto px-2 py-3 text-[10px] text-muted-foreground">
        v0.1.0 · Phase 1
      </div>
    </nav>
  );
}
