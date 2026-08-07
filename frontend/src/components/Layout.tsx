
import './Layout.css';

interface LayoutProps {
  leftColumn: React.ReactNode;
  rightColumn: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ leftColumn, rightColumn }) => {
  return (
    <div className="layout-container">
      <div className="layout-left">
        {leftColumn}
      </div>
      <div className="layout-right">
        {rightColumn}
      </div>
    </div>
  );
};
