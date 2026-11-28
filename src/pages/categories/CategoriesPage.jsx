import { useEffect, useState } from 'react';
import useCategoriesStore from '../../store/categoriesStore';
import useAuthStore from '../../store/authStore';
import CategoryFormModal from '../../components/categories/CategoryFormModal';
import ProfitMarginsModal from '../../components/categories/ProfitMarginsModal';
import { productsAPI } from '../../api/products';
import Layout from '../../components/layout/Layout';
import { exportCategoriesToExcel } from '../../utils/excelExport';
import { confirmDialog } from '../../utils/dialogs';

function CategoriesPage() {
  const { user } = useAuthStore();
  const {
    categories,
    isLoading,
    error,
    fetchCategories,
    createCategory,
    updateCategory,
    deactivateCategory,
    deleteCategory,
    clearError
  } = useCategoriesStore();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [showInactive, setShowInactive] = useState(false);
  // Márgenes de ganancia: solo gerencia los cambia (ver products.routes.js).
  const canEditMargins = ['admin', 'manager', 'super_admin'].includes(user?.role);
  const [marginsTarget, setMarginsTarget] = useState(undefined); // undefined = cerrado
  const [marginByCategory, setMarginByCategory] = useState(new Map());

  const loadMargins = () => {
    productsAPI.getMargins()
      .then((res) => setMarginByCategory(new Map((res.data?.categories || []).map((c) => [c.id, c]))))
      .catch(() => {});
  };

  useEffect(() => {
    fetchCategories(showInactive);
  }, [showInactive]);

  useEffect(() => { loadMargins(); }, [categories]);

  const handleCreate = () => {
    setEditingCategory(null);
    setIsModalOpen(true);
  };

  const handleEdit = (category) => {
    setEditingCategory(category);
    setIsModalOpen(true);
  };

  const handleSaveCategory = async (categoryData) => {
    let success;
    if (editingCategory) {
      success = await updateCategory(editingCategory.id, categoryData);
    } else {
      success = await createCategory(categoryData);
    }

    if (success) {
      setIsModalOpen(false);
      setEditingCategory(null);
    }
  };

  const handleDeactivate = async (id, name) => {
    if (await confirmDialog('Podrás reactivarla después.', { title: `¿Desactivar la categoría "${name}"?`, confirmText: 'Desactivar', tone: 'danger' })) {
      await deactivateCategory(id);
    }
  };

  const handleDelete = async (id, name) => {
    if (await confirmDialog('Esta acción NO se puede deshacer.', { title: `¿Eliminar permanentemente "${name}"?`, confirmText: 'Eliminar', tone: 'danger' })) {
      await deleteCategory(id);
    }
  };

  const handleExport = () => {
    exportCategoriesToExcel(categories, 'categorias');
  };

  const activeCategories = categories.filter(c => c.is_active);
  const inactiveCategories = categories.filter(c => !c.is_active);
  const displayCategories = showInactive ? categories : activeCategories;

  return (
    <Layout>
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100">Categorías</h1>
            <p className="text-sm text-gray-500 mt-0.5 dark:text-gray-500">Organiza tus productos en categorías y subcategorías</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            {canEditMargins && (
              <button
                onClick={() => setMarginsTarget(null)}
                className="inline-flex items-center gap-2 px-4 py-2.5 border border-purple-300 rounded-lg text-sm font-medium text-purple-700 bg-white hover:bg-purple-50 shadow-sm dark:border-purple-800/40 dark:text-purple-300 dark:bg-graphite dark:hover:bg-white/5"
              >
                <span className="font-bold">%</span>
                Márgenes de ganancia
              </button>
            )}
            <button
              onClick={handleExport}
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 shadow-sm dark:border-white/10 dark:text-gray-300 dark:bg-graphite dark:hover:bg-white/5"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Exportar
            </button>
            <button
              onClick={handleCreate}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-orange-600 hover:bg-orange-700 text-white rounded-lg text-sm font-semibold shadow-sm transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Nueva Categoría
            </button>
          </div>
        </div>
        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl shadow-md hover:shadow-xl transition-shadow p-6 border-l-4 border-purple-500 dark:bg-graphite">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Total Categorías</p>
                <p className="text-3xl font-bold text-gray-900 mt-2 dark:text-gray-100">{categories.length}</p>
              </div>
              <div className="w-14 h-14 bg-purple-100 rounded-full flex items-center justify-center dark:bg-purple-900/30">
                <svg className="w-8 h-8 text-purple-600 dark:text-purple-300" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M2 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" />
                </svg>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md hover:shadow-xl transition-shadow p-6 border-l-4 border-green-500 dark:bg-graphite">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Activas</p>
                <p className="text-3xl font-bold text-green-600 mt-2 dark:text-green-400">{activeCategories.length}</p>
              </div>
              <div className="w-14 h-14 bg-green-100 rounded-full flex items-center justify-center dark:bg-green-900/30">
                <svg className="w-8 h-8 text-green-600 dark:text-green-300" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md hover:shadow-xl transition-shadow p-6 border-l-4 border-gray-500 dark:bg-graphite">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Inactivas</p>
                <p className="text-3xl font-bold text-gray-600 mt-2 dark:text-gray-400">{inactiveCategories.length}</p>
              </div>
              <div className="w-14 h-14 bg-gray-100 rounded-full flex items-center justify-center dark:bg-white/5">
                <svg className="w-8 h-8 text-gray-600 dark:text-gray-400" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M13.477 14.89A6 6 0 015.11 6.524l8.367 8.368zm1.414-1.414L6.524 5.11a6 6 0 018.367 8.367zM18 10a8 8 0 11-16 0 8 8 0 0116 0z" clipRule="evenodd" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* Filter */}
        <div className="bg-white rounded-xl shadow-md p-4 dark:bg-graphite">
          <div className="flex items-center justify-between">
            <label className="flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={showInactive}
                onChange={(e) => setShowInactive(e.target.checked)}
                className="w-4 h-4 text-purple-600 border-gray-300 rounded focus:ring-purple-500 dark:border-white/10 dark:bg-graphite-2"
              />
              <span className="ml-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                Mostrar categorías inactivas
              </span>
            </label>
            <span className="text-sm text-gray-500 dark:text-gray-500">
              Mostrando {displayCategories.length} categorías
            </span>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-lg mb-6 flex items-center justify-between dark:bg-red-900/30 dark:border-red-800/40 dark:text-red-300">
            <span>{error}</span>
            <button onClick={clearError} className="text-red-700 hover:text-red-900 dark:text-red-300 dark:hover:text-red-200">
              ✕
            </button>
          </div>
        )}

        {/* Categories Table */}
        <div className="bg-white rounded-xl shadow-md overflow-hidden dark:bg-graphite">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-white/10">
              <thead className="bg-gradient-to-r from-purple-600 to-pink-600 text-white">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider">
                    Nombre
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider">
                    Descripción
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider">
                    Categoría Padre
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider">
                    Margen
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider">
                    Estado
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium uppercase tracking-wider">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200 dark:bg-graphite dark:divide-white/10">
                {isLoading ? (
                  <tr>
                    <td colSpan="6" className="px-6 py-12 text-center">
                      <div className="flex justify-center items-center">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
                      </div>
                    </td>
                  </tr>
                ) : displayCategories.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="px-6 py-12 text-center text-gray-500 dark:text-gray-500">
                      {showInactive ? 'No hay categorías' : 'No hay categorías activas'}
                    </td>
                  </tr>
                ) : (
                  displayCategories.map((category) => (
                    <tr key={category.id} className="hover:bg-gray-50 transition-colors dark:hover:bg-white/5">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="font-medium text-gray-900 dark:text-gray-100">{category.name}</div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm text-gray-500 max-w-xs truncate dark:text-gray-500">
                          {category.description || '-'}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {category.parent ? (
                          <span className="px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300">
                            {category.parent.name}
                          </span>
                        ) : (
                          <span className="text-sm text-gray-400 dark:text-gray-600">Principal</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        {(() => {
                          const m = marginByCategory.get(category.id);
                          if (!m || m.effective_margin === null) return <span className="text-gray-400 dark:text-gray-600">—</span>;
                          const value = `${Number(m.effective_margin).toLocaleString('es-CO', { maximumFractionDigits: 2 })} %`;
                          const label = m.source === 'own' ? null : m.source === 'parent' ? `de ${m.source_name}` : 'global';
                          const content = (
                            <>
                              <span className={m.source === 'own' ? 'font-semibold text-gray-900 dark:text-gray-100' : 'text-gray-600 dark:text-gray-400'}>{value}</span>
                              {label && <span className="ml-1 text-xs text-gray-400">({label})</span>}
                            </>
                          );
                          return canEditMargins ? (
                            <button type="button" onClick={() => setMarginsTarget({ scope: 'category', category_id: category.id })} className="hover:underline" title="Cambiar margen">
                              {content}
                            </button>
                          ) : content;
                        })()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${
                          category.is_active
                            ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
                            : 'bg-gray-100 text-gray-800 dark:bg-white/10 dark:text-gray-400'
                        }`}>
                          {category.is_active ? 'Activa' : 'Inactiva'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => handleEdit(category)}
                            className="text-blue-600 hover:text-blue-900"
                            title="Editar"
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                          </button>
                          {category.is_active ? (
                            <button
                              onClick={() => handleDeactivate(category.id, category.name)}
                              className="text-orange-600 hover:text-orange-900"
                              title="Desactivar"
                            >
                              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                              </svg>
                            </button>
                          ) : (
                            <button
                              onClick={() => handleDelete(category.id, category.name)}
                              className="text-red-600 hover:text-red-900"
                              title="Eliminar permanentemente"
                            >
                              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Category Form Modal */}
      <CategoryFormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingCategory(null);
        }}
        onSave={handleSaveCategory}
        category={editingCategory}
        categories={categories}
      />

      <ProfitMarginsModal
        isOpen={marginsTarget !== undefined}
        onClose={() => setMarginsTarget(undefined)}
        initialTarget={marginsTarget}
        onApplied={loadMargins}
      />
    </Layout>
  );
}

export default CategoriesPage;