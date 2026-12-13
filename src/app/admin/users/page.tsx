"use client";

import React, { useEffect, useState } from "react";
import { Users, ShieldCheck, GraduationCap, Search } from "lucide-react";
import { AdminGuard } from "@/components/AdminGuard";
import { listUsers, updateUserRole } from "@/lib/firestore-service";
import { useAuth } from "@/context/AuthContext";
import { formatDate } from "@/lib/utils";
import type { UserProfile, UserRole } from "@/types";

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const data = await listUsers();
      setUsers(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleToggleRole = async (target: UserProfile) => {
    const nextRole: UserRole = target.role === "admin" ? "student" : "admin";
    if (
      !window.confirm(
        `Đổi vai trò của "${target.displayName}" (${target.email}) thành ${
          nextRole === "admin" ? "Admin" : "Học sinh"
        }?`
      )
    ) {
      return;
    }
    setUpdatingUid(target.uid);
    try {
      await updateUserRole(target.uid, nextRole);
      await loadUsers();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Cập nhật vai trò thất bại");
    } finally {
      setUpdatingUid(null);
    }
  };

  const filtered = users.filter(
    (u) =>
      u.displayName?.toLowerCase().includes(search.toLowerCase()) ||
      u.email?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <AdminGuard>
      <div className="space-y-6">
        <div className="bg-white rounded-3xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              Quản lý Học viên & Phân quyền
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Xem danh sách người dùng đã đăng nhập Google và phân quyền Admin / Học sinh.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo tên hoặc email..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-20 rounded-2xl bg-slate-200/70 animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-12 text-center space-y-2">
            <Users className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="font-bold text-slate-700">Chưa có người dùng nào</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((u) => {
              const isSelf = u.uid === currentUser?.uid;
              return (
                <div
                  key={u.uid}
                  className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    {u.photoURL ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={u.photoURL}
                        alt={u.displayName}
                        className="w-11 h-11 rounded-full object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center shrink-0">
                        {(u.displayName || "U").charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-slate-900 truncate">
                          {u.displayName}
                        </p>
                        {u.role === "admin" ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Admin
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                            <GraduationCap className="w-3.5 h-3.5" />
                            Học sinh
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 truncate">
                        {u.email} • Tham gia {formatDate(u.createdAt)}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isSelf || updatingUid === u.uid}
                    onClick={() => handleToggleRole(u)}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 font-bold text-xs sm:text-sm text-slate-700 disabled:opacity-40 transition-colors cursor-pointer shrink-0"
                  >
                    {isSelf
                      ? "Tài khoản hiện tại"
                      : u.role === "admin"
                      ? "Chuyển thành Học sinh"
                      : "Cấp quyền Admin"}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AdminGuard>
  );
}
