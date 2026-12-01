import type { Freight } from '../../types'

/** Textos de situação usados nas telas do painel de operação. */
export const SITUACAO_DO_FRETE: Record<Freight['status'], string> = {
  aguardando_pagamento: 'Aguardando Pix',
  buscando_motorista: 'Procurando motorista',
  sem_motorista: 'Sem motorista',
  cancelado_cliente: 'Cancelado',
}

export const SITUACAO_DO_PAGAMENTO: Record<string, string> = {
  reservado: 'Reservado',
  pendente: 'Pix pendente',
  pago: 'Pago',
  liberado: 'Reserva desfeita',
  estornado: 'Devolvido',
  cancelado: 'Cancelado',
}

export const SITUACAO_DO_MOTORISTA: Record<string, string> = {
  rascunho: 'Cadastro incompleto',
  em_analise: 'Em análise',
  precisa_corrigir: 'Correção pedida',
  aprovado: 'Aprovado',
  recusado: 'Recusado',
}

export const CATEGORIA: Record<string, string> = {
  carro: 'Carro',
  utilitario: 'Utilitário',
  van: 'Van',
  caminhao_3_4: 'Caminhão 3/4',
}

export function quando(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}
