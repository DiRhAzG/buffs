import { groupFontMatches } from '../font-recognition';
it('groups bar values and buff timers while separating rows and distant numbers', () => {
    const matches = [{char:'4',x:0,y:0},{char:'2',x:6,y:0},{char:'/',x:12,y:0},{char:'9',x:18,y:0},{char:'5',x:60,y:0},{char:'3',x:0,y:12},{char:'m',x:6,y:12}];
    expect(groupFontMatches(matches,6).map(r=>r.text)).toEqual(['42/9','5','3m']);
});
it('reports ambiguous templates rather than choosing a digit silently', () => {
    expect(groupFontMatches([{char:'1',x:0,y:0},{char:'7',x:0,y:0}],6)[0].text).toBe('?');
});
