import Sidebar from '../components/Sidebar'

export default function MainLayout({ children }) {
  return <div className="workspace">
    <Sidebar />
    <main><div className="content">{children}</div></main>
  </div>
}
