import { describe, expect, it } from 'vitest';
import { playbackAction } from '../src/playback-presentation';
import { stepPath, componentHistory, brokerHistory } from '../src/chart-view';
import { visualize, single, fixture } from '../../../tests/helpers/visualization';
import { canonicalJson, modelHash } from '@architecture-simulation/contract';

describe('contextual action is a view of existing lifecycle states', () => {
  it('distinguishes calculation, preparation, playback and replay without transitions', () => {
    expect(playbackAction('ready',false,'ready','empty')).toEqual({action:'play',label:'Play'});
    expect(playbackAction('running',false,'play','empty')).toEqual({action:'pause',label:'Pause calculation'});
    expect(playbackAction('pausing',false,'pause','empty').label).toContain('Pausing');
    expect(playbackAction('paused',false,'pause','empty').label).toBe('Resume calculation');
    expect(playbackAction('completed',true,'pause','empty').label).toBe('Resume pending replay');
    expect(playbackAction('completed',true,'play','empty').label).toBe('Pause pending replay');
    expect(playbackAction('completed',false,'play','playing').label).toBe('Pause playback');
    expect(playbackAction('completed',false,'pause','paused').label).toBe('Resume playback');
    expect(playbackAction('completed',false,'ready','completed').label).toBe('Replay');
    expect(playbackAction('cancelled',false,'stop','stopped').label).toBe('Replay');
  });
});
describe('chart history preserves authoritative values and actual virtual times', () => {
  it('uses unequal timestamps, horizontal display holds and breaks at missing samples', () => {
    const path=stepPath([{timeUs:0,value:0},{timeUs:100,value:2},{timeUs:900,value:1}],1000,2);
    expect(path).toContain('H72');expect(path).toContain('H264');expect(path).not.toContain('L');
    const gap=stepPath([{timeUs:0,value:0},{timeUs:100,value:null},{timeUs:900,value:2}],1000,2);
    expect(gap.match(/M/g)).toHaveLength(2);expect(gap).not.toContain('H');
    expect(stepPath([{timeUs:0,value:0}],0,0)).not.toMatch(/NaN|Infinity/);
  });
  it('keeps broker copy history separate from component/replica history and appends exact final state', () => {
    const {data,result}=visualize(single('async-fixed'));const before=canonicalJson(data),hash=modelHash(fixture('async-fixed'));
    const series=brokerHistory(data,'events');expect(series[0]!.values.map(p=>p.value)).toEqual([...data.frames,...(data.frames.at(-1)?.ordinal===data.final.ordinal?[]:[data.final])].map(f=>f.counters.brokers.find(b=>b.componentId==='events')?.queuedCopies??null));
    expect(brokerHistory(undefined,'events')).toEqual([]);expect(brokerHistory(data,'missing')[0]!.values.every(p=>p.value===null)).toBe(true);
    expect(componentHistory(result,'api')[0]!.values).toEqual(result.snapshots.map(s=>({timeUs:s.atUs,value:s.components.find(c=>c.componentId==='api')!.active})));
    expect(componentHistory(result,'missing')[0]!.values.every(p=>p.value===null)).toBe(true);
    expect(canonicalJson(data)).toBe(before);expect(modelHash(fixture('async-fixed'))).toBe(hash);
  });
});
