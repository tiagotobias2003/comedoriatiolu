import { test, expect } from 'bun:test';
import { accessTabs } from './access-rules';
test('administrador tem acesso total e gestão exclusiva',()=>expect(accessTabs('admin','approved')).toEqual(['counter','orders','kitchen','cash','inventory','menu','deliveries','administration']));
test('gerente tem toda operação mas não administra perfis',()=>expect(accessTabs('gerente','approved')).toEqual(['counter','orders','kitchen','cash','inventory','menu','deliveries']));
test('caixa tem balcão, pedidos, próprio caixa e cardápio',()=>expect(accessTabs('caixa','approved')).toEqual(['counter','orders','cash','menu']));
test('entregador tem somente entregas',()=>expect(accessTabs('entregador','approved')).toEqual(['deliveries']));
test('colaborador pendente não tem operação',()=>expect(accessTabs('gerente','pending')).toEqual([]));
test('colaborador bloqueado não tem operação',()=>expect(accessTabs('admin','blocked')).toEqual([]));
test('cliente não tem operação',()=>expect(accessTabs(null,null)).toEqual([]));
