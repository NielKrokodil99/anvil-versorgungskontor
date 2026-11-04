'use client';
import { useEffect } from 'react';
import release from '../lib/release.json';
import markup from '../lib/shell-markup.json';
export default function Shell(){useEffect(()=>{const script=document.createElement('script');script.type='module';script.src='/app.js?v='+release.buildId;document.body.appendChild(script);return()=>{script.remove();};},[]);return <div dangerouslySetInnerHTML={{__html:markup}}/>;}
