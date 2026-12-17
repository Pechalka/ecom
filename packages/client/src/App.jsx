import { Navigate, NavLink, Route, Routes } from 'react-router-dom';
import HomePage from './pages/HomePage/HomePage.jsx';
import ProductsPage from './pages/ProductsPage/ProductsPage.jsx';
import TestDataPage from './pages/TestDataPage/TestDataPage.jsx';

const App = () => (
  <div>
    <nav className="navbar is-dark" role="navigation" aria-label="main navigation">
      <div className="container">
        <div className="navbar-menu is-active">
          <div className="navbar-start">
            <NavLink to="/" end className="navbar-item">
              Аналитика
            </NavLink>
            <NavLink to="/products" className="navbar-item">
              Товары
            </NavLink>
            <NavLink to="/test-data" className="navbar-item">
              Тестовые данные
            </NavLink>
          </div>
        </div>
      </div>
    </nav>

    <div className="container mt-5 mb-6">
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/products" element={<ProductsPage />} />
        <Route path="/test-data" element={<TestDataPage />} />
        <Route path="/admin" element={<Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  </div>
);

export default App;
