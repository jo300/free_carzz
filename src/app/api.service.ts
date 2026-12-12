import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient, HttpInterceptorFn } from '@angular/common/http';

export interface Img { url: string; thumb: string }
export interface Listing {
  id: number; title: string; description: string; category: string; brand?: string; year?: number;
  fuel?: string; transmission?: string; seats?: number; city: string; price_day: number;
  price_week?: number; price_month?: number; deposit: number; status: string; owner_name?: string;
  images: Img[]; busy?: { date_from: string; date_to: string }[];
}
export interface User { id: number; name: string; email: string; role: 'customer' | 'owner' | 'admin' }
export interface Quote { days: number; rental: number; deposit: number; total: number; commission: number }

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const t = localStorage.getItem('token');
  return next(t && req.url.startsWith('/api') ? req.clone({ setHeaders: { Authorization: `Bearer ${t}` } }) : req);
};

@Injectable({ providedIn: 'root' })
export class Api {
  http = inject(HttpClient);
  user = signal<User | null>(JSON.parse(localStorage.getItem('user') || 'null'));
  isOwner = computed(() => ['owner', 'admin'].includes(this.user()?.role ?? ''));
  isAdmin = computed(() => this.user()?.role === 'admin');

  setSession(r: { token: string; user: User }) {
    localStorage.setItem('token', r.token); localStorage.setItem('user', JSON.stringify(r.user)); this.user.set(r.user);
  }
  logout() { localStorage.clear(); this.user.set(null); }

  login = (b: any) => this.http.post<{ token: string; user: User }>('/api/auth/login', b);
  register = (b: any) => this.http.post<{ token: string; user: User }>('/api/auth/register', b);
  search = (p: Record<string, any>) => {
    const params: any = {}; for (const k in p) if (p[k] !== '' && p[k] != null) params[k] = p[k];
    return this.http.get<{ total: number; pages: number; items: Listing[] }>('/api/listings', { params });
  };
  listing = (id: number) => this.http.get<Listing>(`/api/listings/${id}`);
  quote = (id: number, from: string, to: string) => this.http.get<Quote>(`/api/listings/${id}/quote`, { params: { from, to } });
  create = (fd: FormData) => this.http.post<{ id: number; status: string }>('/api/listings', fd);
  mine = () => this.http.get<Listing[]>('/api/listings/mine');
  remove = (id: number) => this.http.delete(`/api/listings/${id}`);
  book = (b: any) => this.http.post<any>('/api/bookings', b);
  bookings = () => this.http.get<{ made: any[]; received: any[] }>('/api/bookings/mine');
  setBooking = (id: number, status: string) => this.http.patch(`/api/bookings/${id}`, { status });
  pending = () => this.http.get<Listing[]>('/api/admin/pending');
  review = (id: number, action: 'approve' | 'reject') => this.http.post(`/api/admin/listings/${id}/${action}`, {});
}
