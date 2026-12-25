<footer class="pager">
<span>{{ $rows->firstItem()??0 }}–{{ $rows->lastItem()??0 }} of {{ number_format($rows->total()) }}</span>
<label>Rows <select aria-label="Rows per page" onchange="location.href=this.value">
@foreach([2,10,25,50,100] as $n)
<option value="{{ request()->fullUrlWithQuery(['size'=>$n,'page'=>1]) }}" @selected($rows->perPage()===$n)>{{ $n }}</option>
@endforeach</select></label>
<nav aria-label="Pagination">
<a aria-label="Previous page" @if(!$rows->onFirstPage()) href="{{ $rows->previousPageUrl() }}" @else aria-disabled="true" @endif>@include('icon',['icon'=>'chevron-left'])</a>
@php($current=$rows->currentPage())
@php($last=$rows->lastPage())
@foreach(array_unique([1,max(1,$current-1),$current,min($last,$current+1),$last]) as $i)
@continue($i>$last)
@if($i>1 && $i===$current-1 && $i>2 || $i===$last && $i>$current+2)<span>…</span>@endif
<a href="{{ $rows->url($i) }}" @if($current===$i)aria-current="page"@endif>{{ $i }}</a>
@endforeach
<a aria-label="Next page" @if($rows->hasMorePages()) href="{{ $rows->nextPageUrl() }}" @else aria-disabled="true" @endif>@include('icon',['icon'=>'chevron-right'])</a>
</nav></footer>
