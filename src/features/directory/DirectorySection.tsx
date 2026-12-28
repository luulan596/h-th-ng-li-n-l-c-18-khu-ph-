/**
 * ==============================================================================
 * MODULE DANH BẠ - GIAO DIỆN TAB DANH BẠ (DIRECTORY SECTION)
 * ==============================================================================
 * Tách riêng giao diện Tab Danh bạ ra khỏi App.tsx theo kiến trúc Modular.
 * Giữ nguyên 100% class CSS, nút bấm (Thêm lực lượng khác, Thêm cán bộ),
 * StatsOverview, FilterBar, PersonnelCard và PersonnelTable.
 */

import React from 'react';
import { Plus, ShieldPlus } from 'lucide-react';
import { Personnel, FilterState } from '../../types';
import { StatsOverview } from '../../components/StatsOverview';
import { FilterBar } from '../../components/FilterBar';
import { PersonnelCard } from '../../components/PersonnelCard';
import { PersonnelTable } from '../../components/PersonnelTable';
import {
  DEFAULT_DIRECTORY_FILTERS,
  getActiveQuickFilterType,
  applyQuickFilter,
  mergeFilterChanges,
} from './directoryFilters';

export interface DirectorySectionProps {
  personnelList: Personnel[];
  filteredPersonnelList: Personnel[];
  filters: FilterState;
  setFilters: React.Dispatch<React.SetStateAction<FilterState>>;
  availableKhuPhoList: string[];
  viewMode: 'GRID' | 'TABLE';
  onAddOtherForceClick: () => void;
  onAddPersonnelClick: () => void;
  onSelectPerson: (person: Personnel) => void;
}

export const DirectorySection: React.FC<DirectorySectionProps> = ({
  personnelList,
  filteredPersonnelList,
  filters,
  setFilters,
  availableKhuPhoList,
  viewMode,
  onAddOtherForceClick,
  onAddPersonnelClick,
  onSelectPerson,
}) => {
  return (
    <>
      {/* Quick Action Toolbar */}
      <div className="flex flex-wrap items-center justify-end gap-2 mb-3.5">
        {/* Add Other Force Button */}
        <button
          onClick={onAddOtherForceClick}
          className="px-3.5 py-1.5 bg-sky-700 hover:bg-sky-800 text-white rounded-lg text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-2xs transition-all active:scale-95 cursor-pointer"
        >
          <ShieldPlus className="w-3.5 h-3.5" />
          <span>THÊM LỰC LƯỢNG KHÁC</span>
        </button>

        {/* Add Personnel Button */}
        <button
          onClick={onAddPersonnelClick}
          className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-2xs transition-all active:scale-95 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>THÊM CÁN BỘ</span>
        </button>
      </div>

      {/* Top Summary Statistics Cards */}
      <StatsOverview
        personnelList={personnelList}
        currentFilterType={getActiveQuickFilterType(filters)}
        onSelectQuickFilter={(type) => {
          setFilters((prev) => applyQuickFilter(prev, type));
        }}
      />

      {/* Tab 1: Personnel Directory View */}
      <div className="space-y-4">
        {/* Filter Bar */}
        <FilterBar
          filters={filters}
          onFilterChange={(newF) => {
            setFilters((prev) => mergeFilterChanges(prev, newF));
          }}
          onResetFilters={() => {
            setFilters({ ...DEFAULT_DIRECTORY_FILTERS });
          }}
          totalFiltered={filteredPersonnelList.length}
          totalCount={personnelList.length}
          availableKhuPhoList={availableKhuPhoList}
          personnelList={personnelList}
        />

        {/* Content: Cards Grid or Table */}
        {viewMode === 'GRID' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {filteredPersonnelList.length === 0 ? (
              <div className="col-span-full bg-white p-12 rounded-xl text-center border border-slate-200">
                <p className="text-slate-500 font-medium">
                  Không tìm thấy nhân sự phù hợp với từ khóa hoặc bộ lọc.
                </p>
              </div>
            ) : (
              filteredPersonnelList.map((person) => (
                <PersonnelCard
                  key={person.id}
                  personnel={person}
                  onSelectPerson={onSelectPerson}
                />
              ))
            )}
          </div>
        ) : (
          <PersonnelTable
            personnelList={filteredPersonnelList}
            onSelectPerson={onSelectPerson}
          />
        )}
      </div>
    </>
  );
};
