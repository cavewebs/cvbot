<!DOCTYPE html>
<html>
<head>
	<title>
		
	</title>
</head>
<body>
<p>&nbsp;</p>
<table style="border: none; border-collapse: collapse;">
<tbody>
<tr style="height: 80pt;">
<td style="vertical-align: top; padding: 7.2pt 7.2pt 7.2pt 7.2pt;">
<p style="line-height: 1.2; margin-top: 0pt; margin-bottom: 6pt; margin-right: 15pt;"><strong><span style="font-size: 36pt; font-family: Merriweather; color: #000000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">

	<?php echo ucfirst($biodata->f_name).' '.ucfirst($biodata->l_name) ?>
</span></strong></p>
<p style="line-height: 1.38; margin-top: 0pt; margin-bottom: 0pt; margin-right: 15pt;"><span style="font-size: 11pt; font-family: 'Open Sans'; color: #000000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
	<?php  if($summary){ echo ucfirst($summary->sm_info); } ?>
		
	</span></p>
</td>
<td style="vertical-align: top; padding: 7.2pt 7.2pt 7.2pt 7.2pt;">
<p style="line-height: 1.38; margin-top: 0pt; margin-bottom: 0pt; margin-right: 15pt;"><span style="font-size: 11pt; font-family: 'Open Sans'; color: #000000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
	<?php echo $contactDetails->cd_address ?>
	</span></p>
<p style="line-height: 1.38; margin-top: 0pt; margin-bottom: 0pt; margin-right: 15pt;"><span style="font-size: 11pt; font-family: 'Open Sans'; color: #000000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
	<?php echo ucfirst($contactDetails->cd_city).' - '.ucfirst($contactDetails->cd_state) .' '.$contactDetails->cd_zipcode.', '.ucfirst($contactDetails->cd_country); ?>
</span></p>
<p style="line-height: 1.38; margin-top: 0pt; margin-bottom: 0pt; margin-right: 15pt;"><strong><span style="font-size: 11pt; font-family: 'Open Sans'; color: #000000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">

<?php echo $contactDetails->cd_phone; ?>
</span></strong></p>
<p style="line-height: 1.38; margin-top: 0pt; margin-bottom: 0pt; margin-right: 15pt;"><strong><span style="font-size: 11pt; font-family: 'Open Sans'; color: #000000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
<?php echo $contactDetails->cd_email ?></span></strong></p>
</td>
</tr>
	<tr style="height: 588pt;">
		<td style="vertical-align: top; padding: 7.2pt 7.2pt 7.2pt 7.2pt;">
			
			<?php if($education){ ?>

				<h1 style="line-height: 1.2; margin-top: 30pt; margin-bottom: 0pt; margin-right: 15pt;">
					<strong>	
						<span style="font-size: 11pt; font-family: 'Open Sans'; color: #2079c7; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
							EDUCATION
						</span>
					</strong>
				</h1>

				<?php  foreach($education  as $sch){ ?>				

				<h2 style="line-height: 1.2; margin-top: 16pt; margin-bottom: 0pt; margin-right: 15pt;">
					<strong>
						<span style="font-size: 11pt; font-family: Merriweather; color: #000000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
							<?php echo ucfirst($sch->ed_sch);?>, 
						</span>
					</strong>
					<span style="font-size: 11pt; font-family: Merriweather; color: #000000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
						<?php echo ucfirst($sch->ed_city).', '. ucfirst($sch->ed_state); ?>  
						&mdash; 
					</span>
					<em>
						<span style="font-size: 11pt; font-family: Merriweather; color: #000000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
							<?php echo ucfirst($sch->ed_date_grad); ?> 			
						</span>
					</em>
				</h2>
				<h3 style="line-height: 1.2; margin-top: 5pt; margin-bottom: 5pt; margin-right: 15pt;">
					<span style="font-size: 11pt; font-family: 'Open Sans'; color: #111000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
							<strong><?php echo ucfirst($sch->ed_deg) ?> </strong>in <?php echo ucfirst($sch->ed_field);?>

					</span>
				</h3>

						
				<?php $edu = explode(';', $sch->ed_info); 

				foreach ($edu as $key => $value) {
				if ($value!=NULL){?>		
				<p style="line-height: 1.56; margin-top: 6pt; margin-bottom: 0pt; padding-left: 9pt; margin-right: 15pt;">
					<span style="font-size: 11pt; font-family: Merriweather; color: #111000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">

							<?php	echo ucfirst(trim($value)); ?>
							
					</span>
				</p>
				
			<?php } } } } ?>

			<?php if($experiences){ ?>

				<h1 style="line-height: 1.2; margin-top: 30pt; margin-bottom: 0pt; margin-right: 15pt;"><strong><span style="font-size: 11pt; font-family: 'Open Sans'; color: #2079c7; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">EXPERIENCE</span></strong></h1>

				<?php foreach($experiences  as $experience){ ?>
				<h2 style="line-height: 1.2; margin-top: 16pt; margin-bottom: 0pt; margin-right: 15pt;">
					<strong>
						<span style="font-size: 11pt; font-family: Merriweather; color: #000000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; "> <?php echo ucfirst($experience->e_employer); ?>, </span></strong><span style="font-size: 11pt; font-family: Merriweather; color: #000000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">
						<?php echo ucfirst($experience->e_city).', '. ucfirst($experience->e_state); ?> &mdash; </span><em><span style="font-size: 11pt; font-family: Merriweather; color: #000000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">

			 			<?php echo ucfirst($experience->e_jobtitle); ?>

						</span></em></h2>
					<h3 style="line-height: 1.2; margin-top: 5pt; margin-bottom: 5pt; margin-right: 15pt;"><span style="font-size: 11pt; font-family: 'Open Sans'; color: #111000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">		

						<?php echo $experience->e_startdate.'  -  '. $experience->e_enddate; ?>
					</span></h3>
						<?php $ep = explode(';', $experience->e_info);
						foreach ($ep as $key => $value) {
						if ($value!=NULL or $value !=''){?>
						<p style="line-height: 1.56; margin-top: 6pt; margin-bottom: 0pt; margin-right: 15pt;"><span style="font-size: 11pt; font-family: Merriweather; color: #111000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">

						<?php echo ucfirst(trim($value)) ?> 

						</span>

						</p>

						<?php 
							}

						}
					} 
				}
				?>


	</td>

	<td style="vertical-align: top; padding: 7.2pt 7.2pt 7.2pt 7.2pt;">
	<?php if($skills){ ?>
		<h1 style="line-height: 1.2; margin-top: 30pt; margin-bottom: 0pt; margin-right: 15pt;"><strong><span style="font-size: 11pt; font-family: 'Open Sans'; color: #2079c7; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">SKILLS</span></strong></h1>

		<ul style="margin-top: 0pt; margin-bottom: 0pt;">
			<?php  foreach($skills  as $skill){ ?>		
				<li style="list-style-type: disc; font-size: 11pt; font-family: Merriweather; color: #111000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; white-space: pre; margin-left: -18pt; margin-top: 10pt"><span style="font-size: 11pt; font-family: Merriweather; color: #111000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; "> <?php echo ucfirst($skill->sk_name) ?> </span></li>
				<?php } ?>
		</ul>
		<?php } ?>
<h1 style="line-height: 1.2; margin-top: 30pt; margin-bottom: 0pt; margin-right: 15pt;"><strong><span style="font-size: 11pt; font-family: 'Open Sans'; color: #2079c7; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">AWARDS</span></strong></h1>
<p style="line-height: 1.56; margin-top: 16pt; margin-bottom: 0pt; margin-right: 15pt;"><strong><span style="font-size: 11pt; font-family: Merriweather; color: #111000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">Lorem ipsum</span></strong> <strong><span style="font-size: 11pt; font-family: Merriweather; color: #111000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">dolor sit</span></strong><span style="font-size: 11pt; font-family: Merriweather; color: #111000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; "> amet Consectetuer adipiscing elit, Sed diam nonummy</span></p>
<p style="line-height: 1.56; margin-top: 6pt; margin-bottom: 0pt; margin-right: 15pt;"><strong><span style="font-size: 11pt; font-family: Merriweather; color: #111000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">Nibh euismod tincidunt</span></strong><span style="font-size: 11pt; font-family: Merriweather; color: #111000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; "> ut laoreet dolore magna aliquam erat volutpat.</span></p>
<p style="line-height: 1.56; margin-top: 6pt; margin-bottom: 0pt; margin-right: 15pt;"><strong><span style="font-size: 11pt; font-family: Merriweather; color: #111000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">Lorem ipsum dolor sit</span></strong><span style="font-size: 11pt; font-family: Merriweather; color: #111000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; "> amet Consectetuer adipiscing elit, Sed diam nonummy</span></p>
<p style="line-height: 1.56; margin-top: 6pt; margin-bottom: 0pt; margin-right: 15pt;"><strong><span style="font-size: 11pt; font-family: Merriweather; color: #111000; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">Nibh euismod tincidunt</span></strong><span style="font-size: 11pt; font-family: Merriweather; color: #111000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; "> ut laoreet dolore magna aliquam erat volutpat.</span></p>
<h1 style="line-height: 1.2; margin-top: 30pt; margin-bottom: 0pt; margin-right: 15pt;"><strong><span style="font-size: 11pt; font-family: 'Open Sans'; color: #2079c7; background-color: transparent; font-variant: normal; text-decoration: none; vertical-align: baseline; ">LANGUAGES</span></strong></h1>
<p style="line-height: 1.56; margin-top: 16pt; margin-bottom: 0pt; margin-right: 15pt;"><span style="font-size: 11pt; font-family: Merriweather; color: #111000; background-color: transparent; font-weight: 400; font-variant: normal; text-decoration: none; vertical-align: baseline; ">Lorem ipsum, Dolor sit amet, Consectetuer</span></p>
</td>
</tr>
</tbody>
</table>

<script type="text/javascript">
				function daga(gq){
					var q = gq;
					if (gq == 1){
						
							q = 4;
					}
					
					if (gq == 2){
						q = 5;
					}
					puyModal({title:'Choose CV Template',loadPage:'chose_design/'+q});
				}		
			 	
			 	function dwnld(){
					// var f = __filename.split(__dirname+"/").pop();
						// alert(f);
						$.post("download/cv5",
						)

						.done(function(data){
						// console.log(data);
						// alert(data);
						var dat = JSON.parse(data)
						// alert(dat.nextUrl);
						var feedback = dat.feedback;           
						for (var i in feedback) {
						$('<div class="sent p-2 m-0 position-relative" data-is="Sophia - '+getChatTime()+'"><p class="float-left sohbet2">' + feedback[i] + ' </p></div>').appendTo($('#sohbet'));
						};
						// if(dat.preview_link !==null){
						//      var did1 = "preview_cv/"+dat.preview_link;
						//      $('#prevWindow').attr("href", did1);  
						//     }
						$('#nextUrl').val(dat.nextUrl);
						$("#sohbet").animate({ scrollTop: 100000000000000000000000000000000000000 }, "slow"); 
		  				})

			      		.fail(function(data){
			              // alert(data);
			             	$('<div class="sent p-2 m-0 position-relative" data-is="Sophia - '+getChatTime()+'"><p class="float-left sohbet2">Am having some issues connecting to my server, please ensure you have an active connection </p></div>').appendTo($('#sohbet'));
			         		$("#sohbet").animate({ scrollTop: 100000000000000000000000000000000000000 }, "slow"); 
			            });
			            $('#puyModal').modal('hide');
			            }		
			</script>
</body>
</html>
